import { httpService } from './http.service'
import { storageService } from './storage.service'

const ORDER_STORAGE_KEY = 'orderDB'
const GIG_STORAGE_KEY = 'gigDB'
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const reviewService = {
  add,
  getByGig,
  getStats,
  addRating,
}

async function add({ orderId, rating, text }) {
  if (UUID_REGEX.test(String(orderId)))
    return httpService.post('reviews', { orderId, rating, text })

  const order = await storageService.get(ORDER_STORAGE_KEY, orderId)
  if (order.status !== 'COMPLETED') throw new Error('Only completed orders can be reviewed')
  if (order.review) throw new Error('This order has already been reviewed')

  const gigId = order.gigId || order.gig?.id
  const gig = await storageService.get(GIG_STORAGE_KEY, gigId)
  const { id, fullname, imgUrl, country } = order.buyer || {}
  const review = {
    id: crypto.randomUUID(),
    orderId: order.id,
    gigId,
    reviewerId: order.buyerId || id,
    by: { id, fullname, imgUrl, country },
    rating,
    txt: text,
    createdAt: Date.now(),
  }

  await storageService.put(GIG_STORAGE_KEY, { ...gig, reviews: [review, ...(gig.reviews || [])] })
  await storageService.put(ORDER_STORAGE_KEY, { ...order, review })
  return review
}

function getByGig(gigId, { sort = 'relevant', rating, q, page = 1 } = {}) {
  return httpService.get(`gigs/${gigId}/reviews`, {
    sort,
    ...(rating == null ? {} : { rating }),
    ...(q ? { q } : {}),
    page,
  })
}

function addRating(gig) {
  if (gig.reviewsCount != null) return gig
  const { avg, total } = getStats(gig.reviews)
  return { ...gig, rating: total ? avg : null, reviewsCount: total }
}

function getStats(reviews = []) {
  const reviewList = Array.isArray(reviews) ? reviews : []
  const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  let ratingTotal = 0
  let ratedCount = 0

  reviewList.forEach((review) => {
    const rating = Number(review.rating)
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return

    counts[rating] += 1
    ratingTotal += rating
    ratedCount += 1
  })

  return {
    avg: ratedCount ? Math.round((ratingTotal / ratedCount) * 10) / 10 : 0,
    total: reviewList.length,
    counts,
  }
}
