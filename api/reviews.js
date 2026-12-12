import { requireAppUser } from './_lib/auth.js'
import { createHandler, HttpError } from './_lib/http.js'
import { prisma } from './_lib/prisma.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DEFAULT_REVIEWS_LIMIT = 50
const MAX_REVIEWS_LIMIT = 100
const REVIEWER_SELECT = {
  id: true,
  fullname: true,
  imgUrl: true,
  country: true,
}

export default createHandler({
  async GET(req, res) {
    const gigId = getQueryValue(req.query.gigId)
    if (typeof gigId !== 'string' || !UUID_REGEX.test(gigId)) {
      throw new HttpError(400, 'A valid gigId is required')
    }

    const reviews = await prisma.review.findMany({
      where: { gigId },
      include: { reviewer: { select: REVIEWER_SELECT } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: getReviewsLimit(getQueryValue(req.query.limit)),
    })

    return res.status(200).json(reviews.map(toReviewResponse))
  },

  async POST(req, res) {
    const user = await requireAppUser(req)
    const { orderId, rating, text } = req.body ?? {}
    const trimmedText = typeof text === 'string' ? text.trim() : ''

    if (
      typeof orderId !== 'string' ||
      !UUID_REGEX.test(orderId) ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
      trimmedText.length < 10 ||
      trimmedText.length > 1000
    ) {
      throw new HttpError(
        400,
        'Provide a valid orderId, a rating from 1 to 5, and 10 to 1000 characters of review text',
      )
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, buyerId: true, gigId: true, status: true },
    })
    if (!order) throw new HttpError(404, 'Order not found')
    if (order.buyerId !== user.id) throw new HttpError(403, 'Only the buyer can review this order')
    if (order.status !== 'COMPLETED') {
      throw new HttpError(400, 'Only completed orders can be reviewed')
    }

    const existingReview = await prisma.review.findUnique({
      where: { orderId },
      select: { id: true },
    })
    if (existingReview) throw new HttpError(409, 'This order has already been reviewed')

    try {
      const review = await prisma.review.create({
        data: {
          orderId,
          gigId: order.gigId,
          reviewerId: user.id,
          rating,
          text: trimmedText,
        },
        include: { reviewer: { select: REVIEWER_SELECT } },
      })

      return res.status(201).json(toReviewResponse(review))
    } catch (error) {
      if (error.code === 'P2002') {
        throw new HttpError(409, 'This order has already been reviewed')
      }
      throw error
    }
  },
})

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

function getQueryValue(value) {
  return Array.isArray(value) ? value[0] : value
}

export function getReviewsLimit(value) {
  const limit = Number(value)
  if (!Number.isInteger(limit) || limit < 1) return DEFAULT_REVIEWS_LIMIT
  return Math.min(limit, MAX_REVIEWS_LIMIT)
}
