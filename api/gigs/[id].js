import { createHandler, HttpError } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { requireAppUser } from '../_lib/auth.js'
import { SELLER_GIG_INCLUDE, toSellerGig } from '../_lib/seller-gig.js'
import { validateGig } from '../_lib/validate-gig.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FOREIGN_KEY_ERROR = 'P2003'

export default createHandler({
  async PUT(req, res) {
    const gigId = await requireOwnGig(req)
    const { packages, ...gigData } = await validateGig(req.body)
    const tiers = packages.map((pkg) => pkg.tier)

    try {
      const gig = await prisma.$transaction(async (tx) => {
        await tx.package.deleteMany({ where: { gigId, tier: { notIn: tiers } } })
        return tx.gig.update({
          where: { id: gigId },
          data: {
            ...gigData,
            packages: {
              upsert: packages.map((pkg) => ({
                where: { gigId_tier: { gigId, tier: pkg.tier } },
                update: pkg,
                create: pkg,
              })),
            },
          },
          include: SELLER_GIG_INCLUDE,
        })
      })
      return res.status(200).json(toSellerGig(gig))
    } catch (err) {
      if (err.code === FOREIGN_KEY_ERROR) {
        throw new HttpError(409, 'A package that has orders cannot be removed')
      }
      throw err
    }
  },

  async DELETE(req, res) {
    const gigId = await requireOwnGig(req)

    try {
      await prisma.gig.delete({ where: { id: gigId } })
    } catch (err) {
      if (err.code === FOREIGN_KEY_ERROR) {
        throw new HttpError(409, 'A gig that has orders cannot be deleted, pause it instead')
      }
      throw err
    }

    return res.status(200).json({ id: gigId })
  },
})

async function requireOwnGig(req) {
  const user = await requireAppUser(req)
  const gigId = String(req.query.id ?? '')
  if (!UUID_REGEX.test(gigId)) throw new HttpError(404, 'Gig not found')

  const gig = await prisma.gig.findUnique({ where: { id: gigId }, select: { ownerId: true } })
  if (!gig) throw new HttpError(404, 'Gig not found')
  if (gig.ownerId !== user.id) throw new HttpError(403, 'You can only change your own gigs')

  return gigId
}
