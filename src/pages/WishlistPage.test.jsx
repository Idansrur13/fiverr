import { StrictMode } from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { WishlistPage } from './WishlistPage'
import { store } from '../store/store'
import { SET_WISHLIST } from '../store/wishlist.reducer'
import { SET_USER } from '../store/user.reducer'
import { wishlistService } from '../services/wishlist.service'
import demoGigs from '../data/gigs.json'

const loggedinUser = { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' }
const savedGigs = demoGigs.filter((gig) => ['g101', 'g103'].includes(gig.id))

function renderPage() {
  render(
    <StrictMode>
      <Provider store={store}>
        <MemoryRouter initialEntries={['/wishlist']}>
          <WishlistPage />
        </MemoryRouter>
      </Provider>
    </StrictMode>,
  )
}

// The hearts' ids in the store, and GET /api/wishlist answering with those gigs
function saveGigs(gigs) {
  act(() => {
    store.dispatch({ type: SET_WISHLIST, gigIds: gigs.map((gig) => gig.id) })
  })
  return vi.spyOn(wishlistService, 'queryGigs').mockResolvedValue(gigs)
}

describe('WishlistPage', () => {
  beforeEach(() => {
    vi.spyOn(wishlistService, 'queryGigs').mockResolvedValue([])
    act(() => {
      store.dispatch({ type: SET_USER, user: loggedinUser })
      store.dispatch({ type: SET_WISHLIST, gigIds: [], loadFailed: false })
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('loads the saved gigs from the API', async () => {
    const queryGigsSpy = saveGigs(savedGigs)
    renderPage()

    expect(await screen.findAllByRole('article')).toHaveLength(savedGigs.length)
    savedGigs.forEach((gig) => {
      expect(screen.getByRole('heading', { name: gig.title })).toBeInTheDocument()
    })
    screen.getAllByRole('button', { name: 'Remove from wishlist' }).forEach((heart) => {
      expect(heart).toHaveAttribute('aria-pressed', 'true')
    })
    const otherGig = demoGigs.find((gig) => !savedGigs.includes(gig))
    expect(screen.queryByRole('heading', { name: otherGig.title })).not.toBeInTheDocument()
    expect(queryGigsSpy).toHaveBeenCalled()
  })

  it('uses the shared page title style', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { level: 1, name: 'My Wishlist' })).toHaveClass(
      'page-title',
    )
  })

  it('renders an empty state', async () => {
    renderPage()

    expect(
      await screen.findByRole('heading', { name: 'Your wishlist is empty' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Explore gigs' })).toHaveAttribute('href', '/explore')
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('shows an error when the gigs fail to load', async () => {
    saveGigs(savedGigs).mockRejectedValue(new Error('Network error'))
    renderPage()

    expect(
      await screen.findByText("Couldn't load your wishlist. Please try again."),
    ).toBeInTheDocument()
    expect(screen.queryByText('Your wishlist is empty')).not.toBeInTheDocument()
  })

  it('does not show the empty state while the wishlist loads', async () => {
    act(() => {
      store.dispatch({ type: SET_WISHLIST, gigIds: [], isLoaded: false })
    })
    vi.spyOn(wishlistService, 'queryGigs').mockResolvedValue(savedGigs)
    renderPage()

    expect(await screen.findByText('Loading…')).toBeInTheDocument()
    expect(screen.queryByText('Your wishlist is empty')).not.toBeInTheDocument()

    // The hearts' ids arrive
    act(() => {
      store.dispatch({ type: SET_WISHLIST, gigIds: savedGigs.map((gig) => gig.id) })
    })
    expect(await screen.findAllByRole('article')).toHaveLength(savedGigs.length)
  })

  it('shows the saved gigs when the hearts failed to load', async () => {
    act(() => {
      store.dispatch({ type: SET_WISHLIST, gigIds: [], loadFailed: true })
    })
    vi.spyOn(wishlistService, 'queryGigs').mockResolvedValue(savedGigs)
    renderPage()

    expect(await screen.findAllByRole('article')).toHaveLength(savedGigs.length)
    expect(screen.queryByText('Your wishlist is empty')).not.toBeInTheDocument()
    expect(store.getState().wishlistModule.gigIds).toEqual(savedGigs.map((gig) => gig.id))
  })
})
