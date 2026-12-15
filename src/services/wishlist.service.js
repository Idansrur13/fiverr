import { httpService } from './http.service'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The logged in user's saved gigs, in the DB through /api/wishlist (#143)
export const wishlistService = {
  query,
  queryGigs,
  add,
  remove,
  countSaves,
}

// The saved gig ids, for the hearts on the cards
function query() {
  return httpService.get('wishlist', { ids: 1 })
}

// The saved gigs in the card shape, the last saved first (the Wishlist page)
function queryGigs() {
  return httpService.get('wishlist')
}

function add(gigId) {
  return httpService.post('wishlist', { gigId })
}

function remove(gigId) {
  return httpService.delete(`wishlist/${gigId}`)
}

// How many other users saved the gig (the gig page's saves count, #192). A demo gig (g101)
// isn't in the DB, so nobody saved it there.
async function countSaves(gigId, excludeUserId = '') {
  if (!UUID_REGEX.test(gigId)) return 0
  const params = excludeUserId ? { excludeUserId } : undefined
  const { count } = await httpService.get(`wishlist/${gigId}`, params)
  return count
}
