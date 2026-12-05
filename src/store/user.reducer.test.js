import { describe, it, expect } from 'vitest'
import {
  userReducer,
  SET_USER,
  LOGOUT,
  SET_AUTH_ERROR,
  OPEN_LOGIN_MODAL,
  CLOSE_LOGIN_MODAL,
} from './user.reducer'

const user = { id: 'auth-1', fullname: 'Maya Cohen', email: 'maya@test.com', imgUrl: '' }

describe('userReducer', () => {
  it('starts with no user', () => {
    expect(userReducer(undefined, {})).toEqual({
      user: null,
      isAuthChecked: false,
      authErrorMsg: '',
      loginModalMode: null,
    })
  })

  it('SET_USER sets the logged in user', () => {
    const state = userReducer(undefined, { type: SET_USER, user })
    expect(state).toEqual({ user, isAuthChecked: true, authErrorMsg: '', loginModalMode: null })
  })

  it('LOGOUT clears the user', () => {
    const state = userReducer({ user, isAuthChecked: true }, { type: LOGOUT })
    expect(state).toEqual({ user: null, isAuthChecked: true })
  })

  it('marks the session as checked even when nobody is logged in', () => {
    const state = userReducer(undefined, { type: SET_USER, user: null })
    expect(state).toEqual({
      user: null,
      isAuthChecked: true,
      authErrorMsg: '',
      loginModalMode: null,
    })
  })

  it('SET_AUTH_ERROR sets and clears the login error', () => {
    const state = userReducer(undefined, { type: SET_AUTH_ERROR, authErrorMsg: 'Access denied' })
    expect(state.authErrorMsg).toBe('Access denied')
    expect(userReducer(state, { type: SET_AUTH_ERROR, authErrorMsg: '' }).authErrorMsg).toBe('')
  })

  it('opens the login modal in a mode and clears the mode and the error on close', () => {
    const openState = userReducer(
      { ...userReducer(undefined, {}), authErrorMsg: 'Access denied' },
      { type: OPEN_LOGIN_MODAL, mode: 'join' },
    )
    expect(openState.loginModalMode).toBe('join')

    const closedState = userReducer(openState, { type: CLOSE_LOGIN_MODAL })
    expect(closedState.loginModalMode).toBeNull()
    expect(closedState.authErrorMsg).toBe('')
  })
})
