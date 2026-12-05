import { httpService } from './http.service'

// The logged in user's saved gigs, in the DB through /api/wishlist (#143)
export const wishlistService = {
  query,
  queryGigs,
  add,
  remove,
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
