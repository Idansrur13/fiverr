// The last gigs a user opened (#148), in this browser only (localStorage per user), like
// fiverr.com's "Recently viewed". Each gig is kept in the card shape, so the home page shows
// it without loading it again.
import { reviewService } from './review.service'

const STORAGE_KEY_PREFIX = 'recently_viewed_'
const MAX_GIGS = 10

export const recentlyViewedService = {
  query,
  add,
}

// The user's gigs, the last opened first
function query(userId) {
  try {
    const gigs = JSON.parse(localStorage.getItem(STORAGE_KEY_PREFIX + userId)) ?? []
    return gigs.map(reviewService.addRating)
  } catch {
    return []
  }
}

// A gig opened again moves to the top; only the last 10 stay
function add(userId, gig) {
  const preview = toPreview(gig)
  const gigs = [preview, ...query(userId).filter((viewed) => viewed.id !== gig.id)]
  localStorage.setItem(STORAGE_KEY_PREFIX + userId, JSON.stringify(gigs.slice(0, MAX_GIGS)))
}

// Only what GigPreview shows (the gig page's gig also has packages, the description …)
function toPreview(gig) {
  const { id, title, images = [], category, price, daysToMake, owner = {} } = gig
  const { rating, reviewsCount } = reviewService.addRating(gig)
  return {
    id,
    title,
    images,
    category,
    price,
    daysToMake,
    owner: { id: owner.id, fullname: owner.fullname, imgUrl: owner.imgUrl, level: owner.level },
    rating,
    reviewsCount,
  }
}
