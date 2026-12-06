import { createHandler, HttpError } from '../../_lib/http.js'
import { prisma } from '../../_lib/prisma.js'
import { requireAppUser } from '../../_lib/auth.js'
import { SELLER_GIG_INCLUDE, toSellerGig } from '../../_lib/seller-gig.js'
import { GIG_STATUSES } from '../../_lib/validate-gig.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default createHandler({
  async GET(req, res) {
    const user = await requireAppUser(req)
    const gigId = getGigId(req)

    const gig = await prisma.gig.findFirst({
      where: { id: gigId, ownerId: user.id },
      include: SELLER_GIG_INCLUDE,
    })
    if (!gig) throw new HttpError(404, 'Gig not found')

    return res.status(200).json(toSellerGig(gig))
  },

  async PATCH(req, res) {
    const user = await requireAppUser(req)
    const gigId = getGigId(req)

    const gig = await prisma.gig.findUnique({
      where: { id: gigId },
      select: { ownerId: true, packages: { select: { tier: true } } },
    })
    if (!gig) throw new HttpError(404, 'Gig not found')
    if (gig.ownerId !== user.id) throw new HttpError(403, 'You can only change your own gigs')

    const status = req.body?.status
    if (!GIG_STATUSES.includes(status)) {
      throw new HttpError(400, `status must be one of ${GIG_STATUSES.join(', ')}`)
    }
    if (status === 'ACTIVE' && !gig.packages.some((pkg) => pkg.tier === 'BASIC')) {
      throw new HttpError(400, 'Add a Basic package before activating the gig')
    }

    const updatedGig = await prisma.gig.update({
      where: { id: gigId },
      data: { status },
      include: SELLER_GIG_INCLUDE,
    })
    return res.status(200).json(toSellerGig(updatedGig))
  },
})

function getGigId(req) {
  const gigId = String(req.query.id ?? '')
  if (!UUID_REGEX.test(gigId)) throw new HttpError(404, 'Gig not found')
  return gigId
}
