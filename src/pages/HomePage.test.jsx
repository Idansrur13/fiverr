import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import { combineReducers, legacy_createStore as createStore } from 'redux'
import { HomePage } from './HomePage'
import { store } from '../store/store'
import { LOGOUT, SET_USER, userReducer } from '../store/user.reducer'
import { gigReducer } from '../store/gig.reducer'
import { orderReducer } from '../store/order.reducer'
import { wishlistReducer } from '../store/wishlist.reducer'
import { httpService } from '../services/http.service'
import { recentlyViewedService } from '../services/recently-viewed.service'
import demoGigs from '../data/gigs.json'

const loggedinUser = { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' }

// GET /api/gigs: the demo gigs of the asked category (all of them without one)
function mockGigsApi() {
  return vi.spyOn(httpService, 'get').mockImplementation(async (endpoint, params = {}) => {
    const gigs = demoGigs.filter((gig) => !params.category || gig.category === params.category)
    return { gigs: gigs.slice(0, 12), total: gigs.length, page: 1, pageCount: 1 }
  })
}

function renderHome(appStore = store) {
  render(
    <Provider store={appStore}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </Provider>,
  )
}

function logIn() {
  act(() => {
    store.dispatch({ type: SET_USER, user: loggedinUser })
  })
}

describe('HomePage', () => {
  beforeEach(() => {
    localStorage.clear()
    mockGigsApi()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    act(() => {
      store.dispatch({ type: LOGOUT })
    })
  })

  it('shows Welcome back with the first name when logged in', async () => {
    logIn()
    renderHome()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Welcome back, Maya' }),
    ).toBeInTheDocument()
    // Instead of the guest hero
    expect(screen.queryByText(/Hire talent obsessed with getting it right/)).not.toBeInTheDocument()
    // Popular services stays under it
    expect(screen.getByRole('heading', { name: 'Popular services' })).toBeInTheDocument()
    await screen.findByRole('region', { name: 'Gigs you may like' })
  })

  it('shows the guest hero when logged out', () => {
    act(() => {
      store.dispatch({ type: LOGOUT })
    })
    renderHome()

    expect(
      screen.getByRole('heading', { level: 1, name: /Hire talent obsessed with getting it right/ }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Welcome back/)).not.toBeInTheDocument()
  })

  it('shows neither the hero nor Welcome back before the login check ends', () => {
    const uncheckedStore = createStore(
      combineReducers({
        gigModule: gigReducer,
        orderModule: orderReducer,
        userModule: userReducer,
        wishlistModule: wishlistReducer,
      }),
    )
    renderHome(uncheckedStore)

    expect(screen.queryByText(/Hire talent obsessed with getting it right/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Welcome back/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Popular services' })).toBeInTheDocument()
  })

  it('hides Recently viewed when there are no views', async () => {
    logIn()
    renderHome()

    await screen.findByRole('region', { name: 'Gigs you may like' })
    expect(screen.queryByRole('region', { name: 'Recently viewed & more' })).not.toBeInTheDocument()
  })

  it('loads gigs you may like from the most viewed category', async () => {
    const musicGigs = demoGigs.filter((gig) => gig.category === 'music-audio')
    const logoGig = demoGigs.find((gig) => gig.category === 'graphics-design')
    // Two music gigs and one logo gig: music is the most viewed
    ;[musicGigs[0], logoGig, musicGigs[1]].forEach((gig) =>
      recentlyViewedService.add(loggedinUser.id, gig),
    )
    logIn()
    renderHome()

    const recent = screen.getByRole('region', { name: 'Recently viewed & more' })
    expect(within(recent).getAllByRole('article')).toHaveLength(3)

    const mayLike = await screen.findByRole('region', { name: 'Gigs you may like' })
    expect(httpService.get).toHaveBeenCalledWith('gigs', { category: 'music-audio' })
    const titles = within(mayLike)
      .getAllByRole('article')
      .map((card) => within(card).getByRole('heading').textContent)
    // Music gigs, without the ones already in Recently viewed
    expect(titles.length).toBe(musicGigs.length - 2)
    expect(titles).not.toContain(musicGigs[0].title)
    expect(titles).not.toContain(musicGigs[1].title)
  })
})
