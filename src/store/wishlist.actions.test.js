import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { loadWishlist, restoreWishlist, toggleWishlist } from './wishlist.actions'
import { store } from './store'
import { LOGOUT, SET_USER } from './user.reducer'
import { SET_WISHLIST } from './wishlist.reducer'
import { wishlistService } from '../services/wishlist.service'

const maya = { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' }
const noa = { id: 'auth-2', email: 'noa@test.com', fullname: 'Noa Levi', imgUrl: '' }
// What GET /api/wishlist?ids=1 answers for each user
const SAVED_IDS = { [maya.id]: ['gig-1'], [noa.id]: ['gig-3'] }

function mockSavedIds() {
  return vi
    .spyOn(wishlistService, 'query')
    .mockImplementation(async () => SAVED_IDS[store.getState().userModule.user.id])
}

describe('wishlist actions', () => {
  beforeEach(() => {
    store.dispatch({ type: SET_WISHLIST, gigIds: [], loadFailed: false })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    store.dispatch({ type: LOGOUT })
  })

  it('loads the wishlist of the logged-in user, and an empty one when logged out', async () => {
    const querySpy = mockSavedIds()
    store.dispatch({ type: SET_USER, user: maya })
    await loadWishlist()
    expect(store.getState().wishlistModule.gigIds).toEqual(['gig-1'])

    store.dispatch({ type: LOGOUT })
    await loadWishlist()
    expect(store.getState().wishlistModule.gigIds).toEqual([])
    // Logged out, so no request at all
    expect(querySpy).toHaveBeenCalledTimes(1)
  })

  it("ignores an old user's wishlist that arrives after the new user's", async () => {
    let resolveMaya
    vi.spyOn(wishlistService, 'query').mockImplementation(() =>
      store.getState().userModule.user.id === maya.id
        ? new Promise((resolve) => (resolveMaya = () => resolve(SAVED_IDS[maya.id])))
        : Promise.resolve(SAVED_IDS[noa.id]),
    )

    store.dispatch({ type: SET_USER, user: maya })
    const mayaLoad = loadWishlist()
    store.dispatch({ type: SET_USER, user: noa })
    await loadWishlist()
    resolveMaya()
    await mayaLoad

    expect(store.getState().wishlistModule.gigIds).toEqual(['gig-3'])
  })

  it('fills the heart at once and keeps it when saving works', async () => {
    store.dispatch({ type: SET_USER, user: maya })
    let finishSaving
    vi.spyOn(wishlistService, 'add').mockImplementation(
      () => new Promise((resolve) => (finishSaving = resolve)),
    )

    const saving = toggleWishlist('gig-2')
    // Before the server answers
    expect(store.getState().wishlistModule.gigIds).toEqual(['gig-2'])

    finishSaving({ gigId: 'gig-2' })
    await saving
    expect(store.getState().wishlistModule.gigIds).toEqual(['gig-2'])
  })

  it('reverts the heart when saving fails', async () => {
    store.dispatch({ type: SET_USER, user: maya })
    store.dispatch({ type: SET_WISHLIST, gigIds: ['gig-1'] })
    vi.spyOn(wishlistService, 'add').mockRejectedValue(new Error('Network Error'))
    vi.spyOn(wishlistService, 'remove').mockRejectedValue(new Error('Network Error'))

    await expect(toggleWishlist('gig-2')).rejects.toThrow('Network Error')
    expect(store.getState().wishlistModule.gigIds).toEqual(['gig-1'])

    // Removing that fails puts the heart back too
    await expect(toggleWishlist('gig-1')).rejects.toThrow('Network Error')
    expect(store.getState().wishlistModule.gigIds).toEqual(['gig-1'])
  })

  it('reverts only the gig that failed', async () => {
    store.dispatch({ type: SET_USER, user: maya })
    let failA
    vi.spyOn(wishlistService, 'add').mockImplementation((gigId) =>
      gigId === 'gig-a'
        ? new Promise((resolve, reject) => (failA = () => reject(new Error('Network Error'))))
        : Promise.resolve({ gigId }),
    )

    // A is slow and fails; B, clicked meanwhile, is saved
    const savingA = toggleWishlist('gig-a')
    await toggleWishlist('gig-b')
    failA()
    await expect(savingA).rejects.toThrow('Network Error')

    expect(store.getState().wishlistModule.gigIds).toEqual(['gig-b'])
  })

  it('fills the hearts from the saved gigs when loading the wishlist failed', async () => {
    vi.spyOn(wishlistService, 'query').mockRejectedValue(new Error('Network Error'))
    store.dispatch({ type: SET_USER, user: maya })
    await expect(loadWishlist()).rejects.toThrow('Network Error')
    expect(store.getState().wishlistModule).toMatchObject({ gigIds: [], loadFailed: true })

    restoreWishlist([{ id: 'gig-1' }, { id: 'gig-2' }])

    expect(store.getState().wishlistModule).toMatchObject({
      gigIds: ['gig-1', 'gig-2'],
      loadFailed: false,
    })
  })

  it('keeps the loaded hearts when the wishlist loaded', async () => {
    mockSavedIds()
    store.dispatch({ type: SET_USER, user: maya })
    await loadWishlist()

    restoreWishlist([{ id: 'gig-9' }])

    expect(store.getState().wishlistModule.gigIds).toEqual(['gig-1'])
  })
})
