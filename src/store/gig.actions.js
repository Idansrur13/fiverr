import { gigService } from '../services/gig.service'
import { store } from './store'
import {
  ADD_GIG,
  REMOVE_GIG,
  SET_FILTER_BY,
  SET_GIG,
  SET_GIGS,
  SET_GIGS_PAGE,
  SET_GIGS_LOADING,
  UPDATE_GIG,
} from './gig.reducer'

let lastLoadGigsRequestId = 0

export async function loadGigs(filterBy = store.getState().gigModule.filterBy) {
  const requestId = ++lastLoadGigsRequestId
  const gigs = await gigService.query(filterBy)
  // Only the latest request writes to the store, so a slow old query can't overwrite a newer one
  if (requestId === lastLoadGigsRequestId) store.dispatch({ type: SET_GIGS, gigs })
  return gigs
}

// Explore: one sorted page + the total. Shares the request id with loadGigs, because both
// write `gigs`, so the latest request of either one wins.
export async function loadGigsPage(filterBy) {
  const requestId = ++lastLoadGigsRequestId
  store.dispatch({ type: SET_GIGS_LOADING, isLoading: true })
  try {
    const gigsPage = await gigService.queryPage(filterBy)
    if (requestId === lastLoadGigsRequestId) store.dispatch({ type: SET_GIGS_PAGE, gigsPage })
    return gigsPage
  } catch (err) {
    if (requestId === lastLoadGigsRequestId) {
      store.dispatch({ type: SET_GIGS_LOADING, isLoading: false })
    }
    throw err
  }
}

export async function loadSellerGigs(filterBy) {
  const requestId = ++lastLoadGigsRequestId
  const gigs = await gigService.querySellerGigs(filterBy)
  if (requestId === lastLoadGigsRequestId) store.dispatch({ type: SET_GIGS, gigs })
  return gigs
}

export async function loadGig(gigId) {
  const gig = await gigService.getById(gigId)
  store.dispatch({ type: SET_GIG, gig })
  return gig
}

export async function saveGig(gig) {
  const type = gig.id ? UPDATE_GIG : ADD_GIG
  const savedGig = await gigService.save(gig)
  store.dispatch({ type, gig: savedGig })
  return savedGig
}

export async function setGigStatus(gigId, status) {
  const gig = await gigService.setSellerGigStatus(gigId, status)
  store.dispatch({ type: UPDATE_GIG, gig })
  return gig
}

export async function removeGig(gigId) {
  await gigService.remove(gigId)
  store.dispatch({ type: REMOVE_GIG, gigId })
}

export function setFilterBy(filterBy) {
  store.dispatch({ type: SET_FILTER_BY, filterBy })
}
