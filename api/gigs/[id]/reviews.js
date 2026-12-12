import { Prisma } from '@prisma/client'
import { createHandler, HttpError } from '../../_lib/http.js'
import { prisma } from '../../_lib/prisma.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PAGE_SIZE = 5
const MAX_SEARCH_LENGTH = 100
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
    const page = getPage(query.page)
    const rating = getRating(query.rating)
    const searchTxt = getSearchTxt(query.q)
    const sort = query.sort === 'recent' ? 'recent' : 'relevant'
    const skip = (page - 1) * PAGE_SIZE

    const where = {
      gigId,
      ...(rating ? { rating } : {}),
      ...(searchTxt
        ? {
            OR: [
              { text: { contains: searchTxt, mode: 'insensitive' } },
              { reviewer: { fullname: { contains: searchTxt, mode: 'insensitive' } } },
            ],
          }
        : {}),
    }

    const [total, reviews] = await Promise.all([
      prisma.review.count({ where }),
      sort === 'recent'
        ? prisma.review.findMany({
            where,
            include: { reviewer: { select: REVIEWER_SELECT } },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            skip,
            take: PAGE_SIZE,
          })
        : getRelevantPage({ gigId, rating, searchTxt, skip }),
    ])

    return res.status(200).json({
      reviews: reviews.map(toReviewResponse),
      total,
      hasMore: skip + reviews.length < total,
    })
  },
})

// "Most relevant" = longest text first, then newest. Prisma cannot order by length(), so the
// page of ids is read with SQL (ORDER BY ... LIMIT ... OFFSET) and only those reviews are loaded.
async function getRelevantPage({ gigId, rating, searchTxt, skip }) {
  const conditions = [Prisma.sql`r."gigId" = ${gigId}::uuid`]
  if (rating) conditions.push(Prisma.sql`r."rating" = ${rating}`)
  if (searchTxt) {
    const pattern = `%${escapeLike(searchTxt)}%`
    conditions.push(Prisma.sql`(r."text" ILIKE ${pattern} OR u."fullname" ILIKE ${pattern})`)
  }

  const rows = await prisma.$queryRaw`
    SELECT r."id"
    FROM "Review" r
    JOIN "User" u ON u."id" = r."reviewerId"
    WHERE ${Prisma.join(conditions, ' AND ')}
    ORDER BY length(r."text") DESC, r."createdAt" DESC, r."id" DESC
    LIMIT ${PAGE_SIZE} OFFSET ${skip}
  `
  const ids = rows.map((row) => row.id)
  if (!ids.length) return []

  const reviews = await prisma.review.findMany({
    where: { id: { in: ids } },
    include: { reviewer: { select: REVIEWER_SELECT } },
  })
  const reviewsById = new Map(reviews.map((review) => [review.id, review]))
  return ids.map((id) => reviewsById.get(id)).filter(Boolean)
}

function getPage(value) {
  const page = Number(value)
  return Number.isInteger(page) && page > 0 ? page : 1
}

function getRating(value) {
  if (value === undefined || value === '') return null
  const rating = Number(value)
  return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null
}

function getSearchTxt(value) {
  return typeof value === 'string' ? value.trim().slice(0, MAX_SEARCH_LENGTH) : ''
}

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&')
}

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
