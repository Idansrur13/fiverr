import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  becomeSeller,
  closeLoginModal,
  login,
  logout,
  listenToAuthChanges,
  loadLoggedinUser,
  openLoginModal,
  refreshUser,
} from './user.actions'
import { httpService } from '../services/http.service'
import { store } from './store'
import { LOGOUT, SET_AUTH_ERROR } from './user.reducer'
import { SET_BUYER_ORDERS } from './order.reducer'

const { auth } = vi.hoisted(() => ({
  auth: {
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
  },
}))

vi.mock('../services/supabase.service', () => ({
  getSupabase: async () => ({ auth }),
  isSupabaseConfigured: () => true,
}))

const maya = { id: 'auth-1', email: 'maya@test.com', user_metadata: { fullname: 'Maya Cohen' } }
const noa = { id: 'auth-2', email: 'noa@test.com', user_metadata: { fullname: 'Noa Levi' } }
const buyerOrders = [{ id: 'o1', buyer: { id: 'auth-1' }, status: 'PENDING' }]
const mayaAppUser = {
  id: 'auth-1',
  username: 'maya_c',
  fullname: 'Maya Cohen',
  imgUrl: 'https://img.test/maya.png',
  isSeller: true,
  level: 'TOP_RATED',
  about: 'Logo designer',
  country: 'Israel',
  languages: ['English'],
}

function setBuyerOrders() {
  store.dispatch({ type: SET_BUYER_ORDERS, buyerOrders })
}

describe('user actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    auth.signOut.mockResolvedValue({ error: null })
    vi.spyOn(httpService, 'get').mockRejectedValue(new Error('Network Error'))
    store.dispatch({ type: LOGOUT })
    closeLoginModal()
    store.dispatch({ type: SET_BUYER_ORDERS, buyerOrders: [] })
  })

  it('keeps the error from the Google redirect for the sign in modal', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null })
    window.history.pushState({}, '', '/?error=access_denied&error_description=User+denied+access')

    await loadLoggedinUser()

    expect(store.getState().userModule.authErrorMsg).toBe('User denied access')
    expect(window.location.search).toBe('')
    store.dispatch({ type: SET_AUTH_ERROR, authErrorMsg: '' })
  })

  it('sets the app user after login', async () => {
    httpService.get.mockResolvedValue(mayaAppUser)
    auth.signInWithPassword.mockResolvedValue({ data: { user: maya }, error: null })

    const user = await login({ email: 'maya@test.com', password: 'secret123' })

    expect(httpService.get).toHaveBeenCalledWith('users/me')
    expect(user).toEqual({ ...mayaAppUser, email: 'maya@test.com', rating: 0 })
    expect(store.getState().userModule.user).toEqual(user)
  })

  it('keeps the session user when /api/users/me fails', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: maya }, error: null })

    const user = await login({ email: 'maya@test.com', password: 'secret123' })

    expect(user).toMatchObject({ id: 'auth-1', fullname: 'Maya Cohen', level: 'NEW' })
    expect(store.getState().userModule.user).toEqual(user)
  })

  it('loads the app user for the saved session', async () => {
    httpService.get.mockResolvedValue(mayaAppUser)
    auth.getSession.mockResolvedValue({ data: { session: { user: maya } }, error: null })

    await loadLoggedinUser()

    expect(store.getState().userModule.user).toMatchObject({ isSeller: true, level: 'TOP_RATED' })
    expect(store.getState().userModule.isAuthChecked).toBe(true)
  })

  it('refreshUser reloads the app user after a change', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: maya }, error: null })
    await login({ email: 'maya@test.com', password: 'secret123' })
    httpService.get.mockResolvedValue({ ...mayaAppUser, fullname: 'Maya Levi' })

    await refreshUser()

    expect(store.getState().userModule.user).toMatchObject({
      fullname: 'Maya Levi',
      imgUrl: 'https://img.test/maya.png',
      email: 'maya@test.com',
    })
  })

  it('becomeSeller makes the user a seller and reloads the app user', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: maya }, error: null })
    httpService.get.mockResolvedValue({ ...mayaAppUser, isSeller: false })
    await login({ email: 'maya@test.com', password: 'secret123' })
    const postSpy = vi.spyOn(httpService, 'post').mockResolvedValue({ ...mayaAppUser })
    httpService.get.mockResolvedValue({ ...mayaAppUser })

    await becomeSeller()

    expect(postSpy).toHaveBeenCalledWith('users/me/seller')
    expect(store.getState().userModule.user).toMatchObject({ id: 'auth-1', isSeller: true })
    postSpy.mockRestore()
  })

  it('opens and closes the login modal', () => {
    openLoginModal('join')
    expect(store.getState().userModule.loginModalMode).toBe('join')

    openLoginModal()
    expect(store.getState().userModule.loginModalMode).toBe('login')

    closeLoginModal()
    expect(store.getState().userModule.loginModalMode).toBeNull()
  })

  it('opens the sign in modal for an error from the Google redirect', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null })
    window.history.pushState({}, '', '/?error=access_denied&error_description=Access+denied')

    await loadLoggedinUser()

    expect(store.getState().userModule.loginModalMode).toBe('login')
    expect(store.getState().userModule.authErrorMsg).toBe('Access denied')
    closeLoginModal()
    expect(store.getState().userModule.authErrorMsg).toBe('')
  })

  it('clears the header buyer orders on logout', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: maya }, error: null })
    await login({ email: 'maya@test.com', password: 'secret123' })
    setBuyerOrders()

    await logout()

    expect(store.getState().userModule.user).toBeNull()
    expect(store.getState().orderModule.buyerOrders).toEqual([])
  })

  it('clears the buyer orders when another user logs in, and keeps them for the same user', async () => {
    auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } })
    const stopListening = listenToAuthChanges()
    await vi.waitFor(() => expect(auth.onAuthStateChange).toHaveBeenCalled())
    const [[authCallback]] = auth.onAuthStateChange.mock.calls

    authCallback('SIGNED_IN', { user: maya })
    setBuyerOrders()

    authCallback('TOKEN_REFRESHED', { user: maya })
    expect(store.getState().orderModule.buyerOrders).toEqual(buyerOrders)

    authCallback('SIGNED_IN', { user: noa })
    expect(store.getState().userModule.user.id).toBe('auth-2')
    expect(store.getState().orderModule.buyerOrders).toEqual([])

    stopListening()
  })
})
