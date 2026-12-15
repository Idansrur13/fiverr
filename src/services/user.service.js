import { storageService } from './storage.service'
import { reviewService } from './review.service'
import { getSupabase, isSupabaseConfigured } from './supabase.service'
import { httpService } from './http.service'

const DEMO_USER = {
  id: 'u100',
  fullname: 'Guest Seller',
  imgUrl: 'https://i.pravatar.cc/150?img=68',
  level: 'NEW',
  rating: 0,
}

const GIG_STORAGE_KEY = 'gigDB'
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const REDIRECT_ERROR_PARAMS = ['error', 'error_code', 'error_description']

// One set of level texts for the whole app (cards, gig page, seller profile)
const LEVEL_LABELS = {
  NEW: 'New Seller',
  LEVEL_1: 'Level 1',
  LEVEL_2: 'Level 2',
  TOP_RATED: 'Top Rated',
}

// The diamonds fiverr.com shows after a level (filled ◆ / empty ◇)
const LEVEL_DIAMONDS = {
  LEVEL_1: '◆◇◇',
  LEVEL_2: '◆◆◇',
  TOP_RATED: '◆◆◆',
}

let loggedinUser = null

export const userService = {
  getLoggedinUser,
  login,
  loginWithProvider,
  takeRedirectError,
  signup,
  logout,
  getSessionUser,
  getMe,
  becomeSeller,
  onAuthChange,
  getAccessToken,
  getById,
  getLevelLabel,
  getLevelDiamonds,
}

function getLoggedinUser() {
  return { ...(loggedinUser || DEMO_USER) }
}

async function login({ email, password }) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return _setLoggedinUser(data.user)
}

async function loginWithProvider(provider) {
  const supabase = await getSupabase()
  const { origin, pathname, search } = window.location
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${origin}${pathname}${search}` },
  })
  if (error) throw error
}

function takeRedirectError() {
  const url = new URL(window.location.href)
  const hashParams = new URLSearchParams(url.hash.slice(1))
  const errorMsg = url.searchParams.get('error_description') || hashParams.get('error_description')
  if (!errorMsg) return ''

  REDIRECT_ERROR_PARAMS.forEach((param) => {
    url.searchParams.delete(param)
    hashParams.delete(param)
  })
  url.hash = hashParams.toString()
  window.history.replaceState(window.history.state, '', url.toString())
  return errorMsg
}

async function signup({ fullname, email, password }) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { fullname } },
  })
  if (error) throw error
  if (!data.session) throw new Error('Check your email to confirm your account, then sign in.')
  return _setLoggedinUser(data.user)
}

async function logout() {
  if (isSupabaseConfigured()) {
    const supabase = await getSupabase()
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }
  _setLoggedinUser(null)
}

async function getSessionUser() {
  if (!isSupabaseConfigured()) return null
  const supabase = await getSupabase()
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return _setLoggedinUser(data.session?.user)
}

function getMe() {
  return httpService.get('users/me')
}

function becomeSeller() {
  return httpService.post('users/me/seller')
}

function onAuthChange(onChange) {
  if (!isSupabaseConfigured()) return () => {}
  let subscription = null
  let isStopped = false

  getSupabase().then((supabase) => {
    if (isStopped) return
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      onChange(_setLoggedinUser(session?.user))
    })
    subscription = data.subscription
  })

  return () => {
    isStopped = true
    subscription?.unsubscribe()
  }
}

async function getAccessToken() {
  if (!isSupabaseConfigured()) return null
  const supabase = await getSupabase()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

function _setLoggedinUser(authUser) {
  loggedinUser = authUser ? _toUser(authUser) : null
  return loggedinUser && { ...loggedinUser }
}

function _toUser({ id, email, user_metadata: metadata = {} }) {
  return {
    id,
    email,
    fullname:
      metadata.fullname || metadata.full_name || metadata.name || (email || '').split('@')[0],
    imgUrl: metadata.imgUrl || metadata.avatar_url || metadata.picture || '',
    level: 'NEW',
    rating: 0,
  }
}

function getLevelLabel(level) {
  return LEVEL_LABELS[level] || ''
}

function getLevelDiamonds(level) {
  return LEVEL_DIAMONDS[level] || ''
}

// A seller's public profile in the shape of GET /api/users/[id].
// A seller from the DB (a UUID) comes from the API. A demo seller is built from the local
// gigs: the owner of the gigs, the rating over all their reviews, and their ACTIVE gigs.
// An unknown user throws an error with status 404, so the page can tell it from other errors.
async function getById(userId) {
  if (_isDbId(userId)) return _getDbUser(userId)

  const gigs = await storageService.query(GIG_STORAGE_KEY)
  const sellerGigs = gigs.filter((gig) => gig.owner?.id === userId)
  if (!sellerGigs.length) {
    const err = new Error(`Cannot find user ${userId}`)
    err.status = 404
    throw err
  }

  const { id, fullname, imgUrl, level, about, country, languages, createdAt } = sellerGigs[0].owner
  const reviews = sellerGigs
    .flatMap((gig) => gig.reviews ?? [])
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  const { avg, total } = reviewService.getStats(reviews)

  return {
    id,
    // The seed uses the demo id as the username, so it matches the API
    username: id,
    fullname,
    imgUrl,
    level,
    about,
    country,
    languages: languages ?? [],
    createdAt,
    rating: total ? avg : null,
    reviewsCount: total,
    gigs: sellerGigs.filter((gig) => gig.status === 'ACTIVE').map(reviewService.addRating),
    reviews,
  }
}

async function _getDbUser(userId) {
  try {
    return await httpService.get(`users/${userId}`)
  } catch (err) {
    // axios keeps the status on err.response; the pages read it from err.status
    if (err.response?.status) err.status = err.response.status
    throw err
  }
}

function _isDbId(id) {
  return typeof id === 'string' && UUID_REGEX.test(id)
}
