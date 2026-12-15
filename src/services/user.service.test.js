import { describe, it, expect, beforeEach, vi } from 'vitest'
import { userService } from './user.service'
import { httpService } from './http.service'
import demoGigs from '../data/gigs.json'

const { auth } = vi.hoisted(() => ({
  auth: {
    signInWithPassword: vi.fn(),
    signInWithOAuth: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
  },
}))

vi.mock('./supabase.service', () => ({
  getSupabase: async () => ({ auth }),
  isSupabaseConfigured: () => true,
}))

const authUser = {
  id: 'auth-1',
  email: 'maya@test.com',
  user_metadata: { fullname: 'Maya Cohen' },
}

describe('userService', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('getLevelLabel returns one label per level, and nothing for an unknown level', () => {
    expect(userService.getLevelLabel('NEW')).toBe('New Seller')
    expect(userService.getLevelLabel('LEVEL_1')).toBe('Level 1')
    expect(userService.getLevelLabel('LEVEL_2')).toBe('Level 2')
    expect(userService.getLevelLabel('TOP_RATED')).toBe('Top Rated')
    expect(userService.getLevelLabel('SOMETHING_ELSE')).toBe('')
  })

  it('getById returns the seller, the rating over all their reviews and their gigs', async () => {
    const sellerGigs = demoGigs.filter((gig) => gig.owner.id === 'u101')
    const reviews = sellerGigs.flatMap((gig) => gig.reviews)

    const seller = await userService.getById('u101')

    expect(seller).toMatchObject({
      id: 'u101',
      fullname: sellerGigs[0].owner.fullname,
      level: sellerGigs[0].owner.level,
      reviewsCount: reviews.length,
      username: 'u101',
      about: sellerGigs[0].owner.about,
      country: sellerGigs[0].owner.country,
      languages: sellerGigs[0].owner.languages,
    })
    expect(seller.gigs.map((gig) => gig.id).sort()).toEqual(sellerGigs.map((gig) => gig.id).sort())
    // Every review on the seller's gigs, newest first
    expect(seller.reviews).toHaveLength(reviews.length)
    const dates = seller.reviews.map((review) => review.createdAt)
    expect(dates).toEqual([...dates].sort((a, b) => b - a))
  })

  it('getById leaves out gigs that are not active', async () => {
    const sellerGigs = demoGigs.filter((gig) => gig.owner.id === 'u101')
    const pausedGig = { ...sellerGigs[0], id: 'paused-gig', status: 'PAUSED' }
    localStorage.setItem('gigDB', JSON.stringify([...demoGigs, pausedGig]))

    const seller = await userService.getById('u101')

    expect(seller.gigs.map((gig) => gig.id)).not.toContain('paused-gig')
    expect(seller.gigs).toHaveLength(sellerGigs.length)
  })

  it('getById rejects with status 404 for an unknown user', async () => {
    await expect(userService.getById('no-such-user')).rejects.toMatchObject({ status: 404 })
  })

  it('getById loads a seller from the DB (a UUID) from the API', async () => {
    const dbSellerId = 'd738356c-ef63-5b1b-95d2-e67eede4aec0'
    const dbSeller = { id: dbSellerId, fullname: 'Ravi King', gigs: [{ id: 'db-gig' }] }
    const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue(dbSeller)

    await expect(userService.getById(dbSellerId)).resolves.toEqual(dbSeller)
    expect(getSpy).toHaveBeenCalledWith(`users/${dbSellerId}`)
    getSpy.mockRestore()
  })

  it('getById loads a demo seller from the local gigs without calling the server', async () => {
    const getSpy = vi.spyOn(httpService, 'get')

    const seller = await userService.getById('u101')

    expect(seller.id).toBe('u101')
    expect(getSpy).not.toHaveBeenCalled()
    getSpy.mockRestore()
  })

  it('getById rejects with status 404 when the API does not find the seller', async () => {
    const notFound = Object.assign(new Error('Request failed with status code 404'), {
      response: { status: 404 },
    })
    const getSpy = vi.spyOn(httpService, 'get').mockRejectedValue(notFound)

    await expect(userService.getById('00000000-0000-4000-8000-000000000000')).rejects.toMatchObject(
      { status: 404 },
    )
    getSpy.mockRestore()
  })
})

describe('userService auth', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    auth.signOut.mockResolvedValue({ error: null })
    await userService.logout()
  })

  it('loads the app user from /api/users/me', async () => {
    const appUser = {
      id: 'auth-1',
      username: 'maya',
      fullname: 'Maya Cohen',
      imgUrl: 'https://img.test/maya.png',
      isSeller: true,
      level: 'LEVEL_2',
      about: 'Logo designer',
      country: 'Israel',
      languages: ['English', 'Hebrew'],
    }
    const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue(appUser)

    expect(await userService.getMe()).toEqual(appUser)
    expect(getSpy).toHaveBeenCalledWith('users/me')
    getSpy.mockRestore()
  })

  it('getLoggedinUser returns the demo user when nobody is logged in', () => {
    expect(userService.getLoggedinUser()).toMatchObject({ id: 'u100', fullname: 'Guest Seller' })
  })

  it('login returns the user with the full name from the metadata and keeps them logged in', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: authUser }, error: null })

    const user = await userService.login({ email: 'maya@test.com', password: 'secret123' })

    expect(user).toEqual({
      id: 'auth-1',
      email: 'maya@test.com',
      fullname: 'Maya Cohen',
      imgUrl: '',
      level: 'NEW',
      rating: 0,
    })
    expect(userService.getLoggedinUser()).toEqual(user)
  })

  it('login throws the error from Supabase', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: new Error('Invalid login credentials'),
    })

    await expect(
      userService.login({ email: 'maya@test.com', password: 'wrong-pass' }),
    ).rejects.toThrow('Invalid login credentials')
    expect(userService.getLoggedinUser().id).toBe('u100')
  })

  it('logs in with Google through signInWithOAuth', async () => {
    auth.signInWithOAuth.mockResolvedValue({ data: {}, error: null })
    window.history.pushState({}, '', '/gig/g101?package=basic#reviews')

    await userService.loginWithProvider('google')

    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/gig/g101?package=basic` },
    })
    window.history.pushState({}, '', '/')
  })

  it('logs in with Facebook through signInWithOAuth', async () => {
    auth.signInWithOAuth.mockResolvedValue({ data: {}, error: null })
    window.history.pushState({}, '', '/seller/maya')

    await userService.loginWithProvider('facebook')

    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'facebook',
      options: { redirectTo: `${window.location.origin}/seller/maya` },
    })
    window.history.pushState({}, '', '/')
  })

  it('throws when the OAuth request fails', async () => {
    auth.signInWithOAuth.mockResolvedValue({
      data: {},
      error: new Error('Unsupported provider: provider is not enabled'),
    })

    await expect(userService.loginWithProvider('google')).rejects.toThrow(
      'Unsupported provider: provider is not enabled',
    )
  })

  it('takes the name and picture from the Google metadata', async () => {
    const googleUser = {
      id: 'auth-3',
      email: 'dana.levi@gmail.com',
      user_metadata: {
        full_name: 'Dana Levi',
        name: 'Dana',
        avatar_url: 'https://lh3.googleusercontent.com/a/dana',
        picture: 'https://lh3.googleusercontent.com/a/other',
      },
    }
    auth.getSession.mockResolvedValue({ data: { session: { user: googleUser } }, error: null })

    expect(await userService.getSessionUser()).toMatchObject({
      id: 'auth-3',
      fullname: 'Dana Levi',
      imgUrl: 'https://lh3.googleusercontent.com/a/dana',
    })
  })

  it('takeRedirectError returns the error from the redirect and removes it from the URL', () => {
    window.history.pushState(
      {},
      '',
      '/explore?q=logo&error=access_denied&error_code=403&error_description=User+denied+access',
    )

    expect(userService.takeRedirectError()).toBe('User denied access')
    expect(window.location.pathname + window.location.search).toBe('/explore?q=logo')
    expect(userService.takeRedirectError()).toBe('')

    window.history.pushState({}, '', '/#error=server_error&error_description=Something%20failed')
    expect(userService.takeRedirectError()).toBe('Something failed')
    expect(window.location.hash).toBe('')
    window.history.pushState({}, '', '/')
  })

  it('signup sends the full name in the user metadata', async () => {
    auth.signUp.mockResolvedValue({ data: { user: authUser, session: {} }, error: null })

    const user = await userService.signup({
      fullname: 'Maya Cohen',
      email: 'maya@test.com',
      password: 'secret123',
    })

    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'maya@test.com',
      password: 'secret123',
      options: { data: { fullname: 'Maya Cohen' } },
    })
    expect(user.fullname).toBe('Maya Cohen')
  })

  it('signup asks to confirm the email when Supabase returns no session', async () => {
    auth.signUp.mockResolvedValue({ data: { user: authUser, session: null }, error: null })

    await expect(
      userService.signup({ fullname: 'Maya Cohen', email: 'maya@test.com', password: 'secret123' }),
    ).rejects.toThrow('Check your email to confirm your account, then sign in.')
  })

  it('logout goes back to the demo user', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: authUser }, error: null })
    await userService.login({ email: 'maya@test.com', password: 'secret123' })

    await userService.logout()

    expect(auth.signOut).toHaveBeenCalled()
    expect(userService.getLoggedinUser().id).toBe('u100')
  })

  it('getSessionUser restores the user from the saved session', async () => {
    auth.getSession.mockResolvedValue({ data: { session: { user: authUser } }, error: null })

    expect(await userService.getSessionUser()).toMatchObject({
      id: 'auth-1',
      fullname: 'Maya Cohen',
    })
    expect(userService.getLoggedinUser().id).toBe('auth-1')
  })

  it('onAuthChange reports the user on every auth change and can unsubscribe', async () => {
    const unsubscribe = vi.fn()
    auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe } } })
    const onChange = vi.fn()

    const stopListening = userService.onAuthChange(onChange)
    await vi.waitFor(() => expect(auth.onAuthStateChange).toHaveBeenCalled())
    const [[authCallback]] = auth.onAuthStateChange.mock.calls

    authCallback('SIGNED_IN', { user: authUser })
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'auth-1' }))

    authCallback('SIGNED_OUT', null)
    expect(onChange).toHaveBeenLastCalledWith(null)

    stopListening()
    expect(unsubscribe).toHaveBeenCalled()
  })

  it('onAuthChange does not subscribe when it is stopped before Supabase loads', async () => {
    const onChange = vi.fn()

    const stopListening = userService.onAuthChange(onChange)
    stopListening()
    await Promise.resolve()
    await Promise.resolve()

    expect(auth.onAuthStateChange).not.toHaveBeenCalled()
  })
})
