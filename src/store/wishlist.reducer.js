export const SET_WISHLIST = 'SET_WISHLIST'

const initialState = {
  // The logged-in user's saved gigs
  gigIds: [],
  // False until the user's list arrives, so the page doesn't show "empty" while it loads
  isLoaded: false,
  loadFailed: false,
}

export function wishlistReducer(state = initialState, action = {}) {
  switch (action.type) {
    case SET_WISHLIST:
      return {
        ...state,
        gigIds: action.gigIds,
        isLoaded: action.isLoaded ?? true,
        loadFailed: action.loadFailed ?? state.loadFailed,
      }
    default:
      return state
  }
}
