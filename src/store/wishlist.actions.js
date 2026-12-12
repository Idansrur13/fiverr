import { wishlistService } from '../services/wishlist.service'
import { store } from './store'
import { SET_WISHLIST } from './wishlist.reducer'

let lastLoadRequestId = 0

// The logged-in user's saved gigs. A logged-out user has an empty wishlist.
// Only the latest call writes to the store, so after a quick logout / login
// the old user's list can't overwrite the new one.
export async function loadWishlist() {
  const requestId = ++lastLoadRequestId
  const user = store.getState().userModule.user
  try {
    const gigIds = user ? await wishlistService.query() : []
    if (requestId === lastLoadRequestId) {
      store.dispatch({ type: SET_WISHLIST, gigIds, loadFailed: false })
    }
    return gigIds
  } catch (err) {
    // The list is "loaded" (empty) even when its request fails, so no page waits for it forever
    if (requestId === lastLoadRequestId)
      store.dispatch({ type: SET_WISHLIST, gigIds: [], loadFailed: true })
    throw err
  }
}

export function restoreWishlist(savedGigs) {
  if (!store.getState().wishlistModule.loadFailed) return
  store.dispatch({ type: SET_WISHLIST, gigIds: savedGigs.map((gig) => gig.id), loadFailed: false })
}

// Saves the gig, or removes it if it's already saved. The heart changes at once, and goes
// back if the server says no.
export async function toggleWishlist(gigId) {
  const user = store.getState().userModule.user
  if (!user) throw new Error('Only a logged-in user can save gigs')

  const prevGigIds = store.getState().wishlistModule.gigIds
  const isSaved = prevGigIds.includes(gigId)
  const gigIds = isSaved ? prevGigIds.filter((id) => id !== gigId) : [gigId, ...prevGigIds]
  store.dispatch({ type: SET_WISHLIST, gigIds })

  try {
    if (isSaved) await wishlistService.remove(gigId)
    else await wishlistService.add(gigId)
    return gigIds
  } catch (err) {
    // Only this gig goes back, against the list as it is now: other hearts clicked meanwhile
    // keep their own state
    const currentIds = store.getState().wishlistModule.gigIds.filter((id) => id !== gigId)
    store.dispatch({ type: SET_WISHLIST, gigIds: isSaved ? [gigId, ...currentIds] : currentIds })
    throw err
  }
}
