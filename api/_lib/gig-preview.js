import { getGigRating, getGigRatings } from './gig-ratings.js'

export const GIG_PREVIEW_INCLUDE = {
  owner: { select: { id: true, fullname: true, imgUrl: true, level: true } },
  category: { select: { slug: true } },
  packages: { where: { tier: 'BASIC' }, select: { price: true, daysToMake: true } },
}

export async function toGigPreviews(prisma, gigs) {
  const ratings = await getGigRatings(
    prisma,
    gigs.map((gig) => gig.id),
  )
  return gigs.map((gig) => toGigPreview(gig, getGigRating(ratings, gig.id)))
}

function toGigPreview(gig, { rating, reviewsCount }) {
  const [basicPackage] = gig.packages
  return {
    id: gig.id,
    title: gig.title,
    images: gig.images,
    category: gig.category.slug,
    price: basicPackage ? Number(basicPackage.price) : null,
    daysToMake: basicPackage ? basicPackage.daysToMake : null,
    owner: gig.owner,
    rating,
    reviewsCount,
  }
}
