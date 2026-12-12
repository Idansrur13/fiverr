import { createHandler, HttpError } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { getBearerToken, requireAppUser, requireUser } from '../_lib/auth.js'
import { SELLER_GIG_INCLUDE, toSellerGig } from '../_lib/seller-gig.js'
import { validateGig } from '../_lib/validate-gig.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FOREIGN_KEY_ERROR = 'P2003'

// What the public gig page shows: the gig, its packages, its seller's public profile and its
// reviews, in the same shape the page used with the demo data (reviews with txt and by)
const PUBLIC_GIG_INCLUDE = {
  category: { select: { slug: true } },
  owner: {
    select: {
      id: true,
      username: true,
      fullname: true,
      imgUrl: true,
      level: true,
      about: true,
      country: true,
      languages: true,
      createdAt: true,
    },
  },
  packages: { orderBy: { tier: 'asc' }, select: SELLER_GIG_INCLUDE.packages.select },
  extras: {
    orderBy: { price: 'asc' },
    select: { id: true, title: true, description: true, price: true, extraDays: true },
  },
  reviews: {
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      rating: true,
      text: true,
      createdAt: true,
      reviewer: { select: { id: true, fullname: true, imgUrl: true, country: true } },
    },
  },
}

export default createHandler({
  async GET(req, res) {
    const gigId = String(req.query.id ?? '')
    if (!UUID_REGEX.test(gigId)) throw new HttpError(404, 'Gig not found')

    const gig = await prisma.gig.findUnique({ where: { id: gigId }, include: PUBLIC_GIG_INCLUDE })
    const isVisible = gig && (gig.status === 'ACTIVE' || (await isGigOwner(req, gig.owner.id)))
    if (!isVisible) throw new HttpError(404, 'Gig not found')

    return res.status(200).json(toPublicGig(gig))
  },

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

async function isGigOwner(req, ownerId) {
  if (!getBearerToken(req)) return false
  try {
    const authUser = await requireUser(req)
    return authUser.id === ownerId
  } catch (err) {
    if (err instanceof HttpError) return false
    throw err
  }
}

async function requireOwnGig(req) {
  const user = await requireAppUser(req)
  const gigId = String(req.query.id ?? '')
  if (!UUID_REGEX.test(gigId)) throw new HttpError(404, 'Gig not found')

  const gig = await prisma.gig.findUnique({ where: { id: gigId }, select: { ownerId: true } })
  if (!gig) throw new HttpError(404, 'Gig not found')
  if (gig.ownerId !== user.id) throw new HttpError(403, 'You can only change your own gigs')

  return gigId
}

function toPublicGig(gig) {
  const packages = gig.packages.map((pkg) => ({ ...pkg, price: Number(pkg.price) }))
  const basicPackage = packages.find((pkg) => pkg.tier === 'BASIC')
  const extras = (gig.extras || []).map((extra) => ({ ...extra, price: Number(extra.price) }))
  const reviews = gig.reviews.map(({ id, rating, text, createdAt, reviewer }) => ({
    id,
    rating,
    txt: text,
    createdAt,
    by: reviewer,
  }))
  const ratings = reviews.map((review) => review.rating)

  return {
    id: gig.id,
    title: gig.title,
    description: gig.description,
    category: gig.category.slug,
    tags: gig.tags,
    images: gig.images,
    status: gig.status,
    price: basicPackage?.price ?? null,
    daysToMake: basicPackage?.daysToMake ?? null,
    packages,
    extras,
    owner: {
      ...gig.owner,
      rating: ratings.length
        ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
        : null,
    },
    reviews,
    createdAt: gig.createdAt,
  }
}
