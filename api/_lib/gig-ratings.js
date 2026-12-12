const STARS = [5, 4, 3, 2, 1]

export function roundRating(avg) {
  return avg == null ? null : Math.round(avg * 10) / 10
}

export async function getGigRatings(prisma, gigIds) {
  const ratings = new Map()
  if (!gigIds.length) return ratings

  const groups = await prisma.review.groupBy({
    by: ['gigId'],
    where: { gigId: { in: gigIds } },
    _avg: { rating: true },
    _count: { _all: true },
  })
  groups.forEach((group) => {
    ratings.set(group.gigId, {
      rating: roundRating(group._avg.rating),
      reviewsCount: group._count._all,
    })
  })
  return ratings
}

export function getGigRating(ratings, gigId) {
  return ratings.get(gigId) ?? { rating: null, reviewsCount: 0 }
}

export async function getGigRatingDetails(prisma, gigId) {
  const groups = await prisma.review.groupBy({
    by: ['rating'],
    where: { gigId },
    _count: { _all: true },
  })

  const starCounts = Object.fromEntries(STARS.map((star) => [star, 0]))
  let ratingTotal = 0
  let reviewsCount = 0
  groups.forEach((group) => {
    starCounts[group.rating] = group._count._all
    ratingTotal += group.rating * group._count._all
    reviewsCount += group._count._all
  })

  return {
    rating: reviewsCount ? roundRating(ratingTotal / reviewsCount) : null,
    reviewsCount,
    starCounts,
  }
}
