import { StrictMode } from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { Provider } from 'react-redux'
import { SellerProfilePage } from './SellerProfilePage'
import { userService } from '../services/user.service'
import { store } from '../store/store'
import demoGigs from '../data/gigs.json'

const SELLER_ID = 'u101'
const sellerGigs = demoGigs.filter((gig) => gig.owner.id === SELLER_ID)
const activeGigs = sellerGigs.filter((gig) => gig.status === 'ACTIVE')
const seller = sellerGigs[0].owner
const sellerReviews = sellerGigs.flatMap((gig) => gig.reviews)

function renderProfile(userId = SELLER_ID) {
  render(
    <StrictMode>
      <Provider store={store}>
        <MemoryRouter initialEntries={[`/user/${userId}`]}>
          <Routes>
            <Route path="/user/:userId" element={<SellerProfilePage />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    </StrictMode>,
  )
}

describe('SellerProfilePage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the seller details', async () => {
    renderProfile()
    const avgRating =
      sellerReviews.reduce((sum, review) => sum + review.rating, 0) / sellerReviews.length

    const name = await screen.findByRole('heading', { level: 1, name: seller.fullname })
    const header = name.closest('header')
    expect(within(header).getByText(`@${SELLER_ID}`)).toBeInTheDocument()
    // The shared level badge, like on the gig card and the gig page
    const level = within(header).getByText('Top Rated')
    expect(level).toHaveClass('level-badge', 'top-rated')
    expect(within(level).getByText('◆◆◆')).toBeInTheDocument()
    expect(within(header).getByText(avgRating.toFixed(1))).toBeInTheDocument()
    expect(within(header).getByText(`(${sellerReviews.length} reviews)`)).toBeInTheDocument()
    // The one-line description is the first sentence of "about"
    expect(within(header).getByText(seller.about.split('. ')[0] + '.')).toBeInTheDocument()
  })

  it('renders the country and languages', async () => {
    renderProfile()

    const name = await screen.findByRole('heading', { level: 1, name: seller.fullname })
    const header = name.closest('header')
    expect(within(header).getByText(seller.country)).toBeInTheDocument()
    expect(within(header).getByText(seller.languages.join(', '))).toBeInTheDocument()
  })

  it('renders the about text', async () => {
    renderProfile()

    const about = await screen.findByRole('heading', { level: 2, name: 'About me' })
    expect(within(about.closest('section')).getByText(seller.about)).toBeInTheDocument()
  })

  it('renders a placeholder when the seller has no about text', async () => {
    vi.spyOn(userService, 'getById').mockResolvedValue({
      ...seller,
      username: SELLER_ID,
      about: '',
      country: '',
      languages: [],
      rating: null,
      reviewsCount: 0,
      gigs: [],
      reviews: [],
    })
    renderProfile()

    expect(
      await screen.findByText("This seller hasn't written about themselves yet."),
    ).toBeInTheDocument()
    expect(screen.getByText(`${seller.fullname} has no active gigs right now.`)).toBeInTheDocument()
    expect(document.querySelector('.seller-profile-details')).toBeNull()
  })

  it('renders a service card for each gig', async () => {
    renderProfile()

    const services = await screen.findByRole('heading', { level: 2, name: 'See my services' })
    const cards = within(services.closest('section')).getAllByRole('article')
    expect(cards).toHaveLength(activeGigs.length)
    activeGigs.forEach((gig, idx) => {
      expect(within(cards[idx]).getByRole('link', { name: gig.title })).toHaveAttribute(
        'href',
        `/gig/${gig.id}`,
      )
      expect(within(cards[idx]).getByText(`From $${gig.price}`)).toBeInTheDocument()
      expect(within(cards[idx]).getByRole('link', { name: 'More details' })).toHaveAttribute(
        'href',
        `/gig/${gig.id}`,
      )
    })
    // Gigs of other sellers never show
    const otherGig = demoGigs.find((gig) => gig.owner.id !== SELLER_ID)
    expect(screen.queryByRole('link', { name: otherGig.title })).not.toBeInTheDocument()
  })

  it('renders the reviews on all the seller gigs', async () => {
    renderProfile()

    const reviews = await screen.findByRole('heading', { level: 2, name: 'Reviews' })
    const section = reviews.closest('section')
    expect(
      within(section).getByText(`${sellerReviews.length} reviews for this seller`),
    ).toBeInTheDocument()
    expect(within(section).getByText(sellerReviews[0].txt)).toBeInTheDocument()
  })

  it('marks the clicked tab as active', async () => {
    const user = userEvent.setup()
    renderProfile()

    const tabs = await screen.findByRole('navigation', { name: 'Profile sections' })
    expect(within(tabs).getByRole('link', { name: 'About Me' })).toHaveAttribute(
      'aria-current',
      'true',
    )

    await user.click(within(tabs).getByRole('link', { name: 'Reviews' }))

    expect(within(tabs).getByRole('link', { name: 'Reviews' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(within(tabs).getByRole('link', { name: 'About Me' })).not.toHaveAttribute('aria-current')
  })

  it('renders the contact card with a disabled Contact me', async () => {
    renderProfile()

    const card = await screen.findByRole('complementary', { name: `Contact ${seller.fullname}` })
    expect(within(card).getByRole('button', { name: 'Contact me' })).toBeDisabled()
  })

  it('shows a not found message for an unknown user', async () => {
    renderProfile('no-such-user')

    expect(await screen.findByRole('heading', { level: 1, name: 'Seller not found' })).toHaveClass(
      'page-title',
    )
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('shows an error, not "not found", when loading fails', async () => {
    vi.spyOn(userService, 'getById').mockRejectedValue(new Error('Network error'))
    renderProfile()

    expect(
      await screen.findByText("Couldn't load this seller. Please try again."),
    ).toBeInTheDocument()
    expect(screen.queryByText('Seller not found')).not.toBeInTheDocument()
  })
})
