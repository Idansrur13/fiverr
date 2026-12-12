import { userService } from '../services/user.service'
import { store } from './store'
import {
  CLOSE_LOGIN_MODAL,
  LOGOUT,
  OPEN_LOGIN_MODAL,
  SET_AUTH_ERROR,
  SET_USER,
} from './user.reducer'
import { SET_BUYER_ORDERS } from './order.reducer'

const LOGIN_MODAL_MODES = ['login', 'join']

export async function login(credentials) {
  return setSessionUser(await userService.login(credentials))
}

export function loginWithProvider(provider) {
  return userService.loginWithProvider(provider)
}

export function clearAuthError() {
  store.dispatch({ type: SET_AUTH_ERROR, authErrorMsg: '' })
}

export function openLoginModal(mode = 'login') {
  const modalMode = LOGIN_MODAL_MODES.includes(mode) ? mode : 'login'
  store.dispatch({ type: OPEN_LOGIN_MODAL, mode: modalMode })
}

export function closeLoginModal() {
  store.dispatch({ type: CLOSE_LOGIN_MODAL })
}

export async function signup(credentials) {
  return setSessionUser(await userService.signup(credentials))
}

export async function logout() {
  await userService.logout()
  store.dispatch({ type: LOGOUT })
  clearBuyerOrders()
}

export async function loadLoggedinUser() {
  const redirectErrorMsg = userService.takeRedirectError()
  if (redirectErrorMsg) {
    store.dispatch({ type: SET_AUTH_ERROR, authErrorMsg: redirectErrorMsg })
    openLoginModal('login')
  }
  let sessionUser
  try {
    sessionUser = await userService.getSessionUser()
  } catch {
    store.dispatch({ type: LOGOUT })
    clearBuyerOrders()
    return null
  }
  return setSessionUser(sessionUser)
}

export function listenToAuthChanges() {
  return userService.onAuthChange((sessionUser) => {
    const currentUser = store.getState().userModule.user
    if (sessionUser && currentUser?.id === sessionUser.id) return
    setSessionUser(sessionUser)
  })
}

export async function refreshUser() {
  const user = store.getState().userModule.user
  if (!user) return null
  const appUser = await userService.getMe()
  return setAppUser(user.id, appUser)
}

export async function becomeSeller() {
  await userService.becomeSeller()
  return refreshUser()
}

async function setSessionUser(sessionUser) {
  setUser(sessionUser)
  if (!sessionUser) return null
  try {
    const appUser = await userService.getMe()
    return setAppUser(sessionUser.id, appUser)
  } catch {
    return store.getState().userModule.user ?? sessionUser
  }
}

function setAppUser(userId, appUser) {
  const currentUser = store.getState().userModule.user
  if (!currentUser || currentUser.id !== userId || appUser?.id !== userId) return currentUser
  const user = { ...currentUser, ...appUser }
  setUser(user)
  return user
}

function setUser(user) {
  const prevUserId = store.getState().userModule.user?.id
  store.dispatch({ type: SET_USER, user })
  if (prevUserId !== user?.id) clearBuyerOrders()
}

function clearBuyerOrders() {
  store.dispatch({ type: SET_BUYER_ORDERS, buyerOrders: [] })
}
