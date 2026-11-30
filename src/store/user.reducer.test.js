import { describe, it, expect } from 'vitest'
import { userReducer, SET_USER, LOGOUT, SET_AUTH_ERROR } from './user.reducer'

const user = { id: 'auth-1', fullname: 'Maya Cohen', email: 'maya@test.com', imgUrl: '' }

describe('userReducer', () => {
  it('starts with no user', () => {
    expect(userReducer(undefined, {})).toEqual({
      user: null,
      isAuthChecked: false,
      authErrorMsg: '',
    })
  })

  it('SET_USER sets the logged in user', () => {
    const state = userReducer(undefined, { type: SET_USER, user })
    expect(state).toEqual({ user, isAuthChecked: true, authErrorMsg: '' })
  })

  it('LOGOUT clears the user', () => {
    const state = userReducer({ user, isAuthChecked: true }, { type: LOGOUT })
    expect(state).toEqual({ user: null, isAuthChecked: true })
  })

  it('marks the session as checked even when nobody is logged in', () => {
    const state = userReducer(undefined, { type: SET_USER, user: null })
    expect(state).toEqual({ user: null, isAuthChecked: true, authErrorMsg: '' })
  })

  it('SET_AUTH_ERROR sets and clears the login error', () => {
    const state = userReducer(undefined, { type: SET_AUTH_ERROR, authErrorMsg: 'Access denied' })
    expect(state.authErrorMsg).toBe('Access denied')
    expect(userReducer(state, { type: SET_AUTH_ERROR, authErrorMsg: '' }).authErrorMsg).toBe('')
  })
})
