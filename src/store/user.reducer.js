export const SET_USER = 'SET_USER'
export const LOGOUT = 'LOGOUT'
export const SET_AUTH_ERROR = 'SET_AUTH_ERROR'
export const OPEN_LOGIN_MODAL = 'OPEN_LOGIN_MODAL'
export const CLOSE_LOGIN_MODAL = 'CLOSE_LOGIN_MODAL'

const initialState = {
  user: null,
  isAuthChecked: false,
  authErrorMsg: '',
  loginModalMode: null,
}

export function userReducer(state = initialState, action = {}) {
  switch (action.type) {
    case SET_USER:
      return { ...state, user: action.user, isAuthChecked: true }
    case LOGOUT:
      return { ...state, user: null, isAuthChecked: true }
    case SET_AUTH_ERROR:
      return { ...state, authErrorMsg: action.authErrorMsg }
    case OPEN_LOGIN_MODAL:
      return { ...state, loginModalMode: action.mode }
    case CLOSE_LOGIN_MODAL:
      return { ...state, loginModalMode: null, authErrorMsg: '' }
    default:
      return state
  }
}
