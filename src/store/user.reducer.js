export const SET_USER = 'SET_USER'
export const LOGOUT = 'LOGOUT'
export const SET_AUTH_ERROR = 'SET_AUTH_ERROR'

const initialState = {
  user: null,
  isAuthChecked: false,
  authErrorMsg: '',
}

export function userReducer(state = initialState, action = {}) {
  switch (action.type) {
    case SET_USER:
      return { ...state, user: action.user, isAuthChecked: true }
    case LOGOUT:
      return { ...state, user: null, isAuthChecked: true }
    case SET_AUTH_ERROR:
      return { ...state, authErrorMsg: action.authErrorMsg }
    default:
      return state
  }
}
