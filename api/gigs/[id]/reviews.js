import { createHandler, HttpError } from '../../_lib/http.js'
import { prisma } from '../../_lib/prisma.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PAGE_SIZE = 5
const REVIEWER_SELECT = {
  id: true,
  fullname: true,
  imgUrl: true,
  country: true,
}

export default createHandler({
  async GET(req, res) {
    const gigId = String(req.query.id ?? '')
    if (!UUID_REGEX.test(gigId)) throw new HttpError(404, 'Gig not found')

    const gig = await prisma.gig.findUnique({ where: { id: gigId }, select: { id: true } })
    if (!gig) throw new HttpError(404, 'Gig not found')

    const query = getQueryValues(req.query)
    const pageValue = Number(query.page)
    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1
    const ratingValue = Number(query.rating)
    const hasValidRating =
      query.rating !== undefined &&
      query.rating !== '' &&
      Number.isInteger(ratingValue) &&
      ratingValue >= 1 &&
      ratingValue <= 5
    const where = {
      gigId,
      ...(hasValidRating ? { rating: ratingValue } : {}),
    }
    const sort = query.sort === 'recent' ? 'recent' : 'relevant'
    const skip = (page - 1) * PAGE_SIZE
    const [total, reviews] = await Promise.all([
      prisma.review.count({ where }),
      prisma.review.findMany({
        where,
        include: { reviewer: { select: REVIEWER_SELECT } },
        ...(sort === 'recent'
          ? { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip, take: PAGE_SIZE }
          : {}),
      }),
    ])
    const sortedReviews =
      sort === 'recent'
        ? reviews
        : reviews
            .sort(
              (a, b) =>
                b.text.length - a.text.length ||
                b.createdAt.getTime() - a.createdAt.getTime() ||
                b.id.localeCompare(a.id),
            )
            .slice(skip, skip + PAGE_SIZE)

    return res.status(200).json({
      reviews: sortedReviews.map(toReviewResponse),
      total,
      hasMore: skip + sortedReviews.length < total,
    })
  },
})

function getQueryValues(query) {
  return Object.fromEntries(
    Object.entries(query).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  )
}

function toReviewResponse(review) {
  return {
    id: review.id,
    orderId: review.orderId,
    gigId: review.gigId,
    reviewerId: review.reviewerId,
    by: review.reviewer,
    rating: review.rating,
    text: review.text,
    txt: review.text,
    createdAt: review.createdAt,
  }
}
