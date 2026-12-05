import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { Provider } from 'react-redux'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GigDetailsPage } from './GigDetailsPage'
import { gigService } from '../services/gig.service'
import { reviewService } from '../services/review.service'
import gigs from '../data/gigs.json'
import { store } from '../store/store'
import { SET_GIG } from '../store/gig.reducer'

vi.mock('../services/gig.service', () => ({
  gigService: {
    getById: vi.fn(),
    getDefaultFilter: vi.fn(() => ({
      txt: '',
      category: '',
      minPrice: '',
      maxPrice: '',
      daysToMake: '',
    })),
  },
}))

const gig = gigs.find((item) => item.id === 'g101')

function renderWithRoute(gigId = 'g101') {
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/gig/${gigId}`]}>
        <Routes>
          <Route path="/gig/:gigId" element={<GigDetailsPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

describe('GigDetailsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
    store.dispatch({ type: SET_GIG, gig: null })
  })

  it('shows a loader while the gig is loading', () => {
    gigService.getById.mockReturnValue(new Promise(() => {}))
    renderWithRoute('g101')
    expect(screen.getByText(/loading/i)).toBeInTheDocument()
  })

  it('loads the gig by the id in the url', async () => {
    gigService.getById.mockResolvedValue(gig)

    renderWithRoute('g101')
    expect(gigService.getById).toHaveBeenCalledWith('g101')
    expect(await screen.findByRole('heading', { name: gig.title })).toBeInTheDocument()
  })

  it('shows a not found message for an unknown gig id', async () => {
    gigService.getById.mockRejectedValue(new Error('Cannot find unknown-id in gigDB'))
    renderWithRoute('unknown-id')
    expect(await screen.findByText('Gig not found')).toBeInTheDocument()
  })

  it('does not show a gig left in the store for a different id', async () => {
    store.dispatch({ type: SET_GIG, gig })
    gigService.getById.mockRejectedValue(new Error('Cannot find unknown-id in gigDB'))

    renderWithRoute('unknown-id')
    expect(await screen.findByText('Gig not found')).toBeInTheDocument()
    expect(screen.queryByText(gig.title)).not.toBeInTheDocument()
  })

  it('renders the title, description and category breadcrumb', async () => {
    gigService.getById.mockResolvedValue(gig)

    const { container } = renderWithRoute('g101')
    expect(await screen.findByRole('heading', { name: gig.title })).toBeInTheDocument()
    expect(screen.getByText(gig.description)).toBeInTheDocument()

    const breadcrumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    const categoryLink = within(breadcrumbs).getByRole('link', { name: 'Graphics Design' })
    expect(categoryLink).toHaveAttribute('href', '/explore?category=graphics-design')

    expect(screen.getAllByText('Top Rated')).toHaveLength(2)
    expect(screen.getAllByText('5.0').length).toBeGreaterThan(0)
    expect(screen.getByText(`(${gig.reviews.length} reviews)`)).toBeInTheDocument()
    expect(
      within(container.querySelector('.about-seller')).getByText(`(${gig.reviews.length})`),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Reviews' })).toBeInTheDocument()
    expect(screen.getByText(gig.reviews[0].txt)).toBeInTheDocument()
  })

  it('renders About the seller before the reviews', async () => {
    gigService.getById.mockResolvedValue(gig)
    renderWithRoute('g101')

    const aboutSellerHeading = await screen.findByRole('heading', {
      name: `Get to know ${gig.owner.fullname}`,
    })
    const reviewsHeading = screen.getByRole('heading', { name: 'Reviews' })

    expect(
      aboutSellerHeading.compareDocumentPosition(reviewsHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(document.getElementById('gig-reviews')).toBe(reviewsHeading.closest('section'))
    expect(screen.getAllByRole('link', { name: `${gig.reviews.length} reviews` })).toHaveLength(1)
  })

  it('renders the order card inside the sidebar without a nested aside', async () => {
    gigService.getById.mockResolvedValue(gig)
    const { container } = renderWithRoute('g101')

    expect(await screen.findByText('$45')).toBeInTheDocument()
    const sidebar = container.querySelector('.gig-details-sidebar')
    const orderCard = sidebar.querySelector('.order-card')

    expect(orderCard).toBeInTheDocument()
    expect(orderCard.tagName).toBe('DIV')
    expect(sidebar.querySelector('aside')).toBeNull()
  })

  it('renders reviews loaded from the reviews API', async () => {
    const gigId = 'c174c7b5-393d-4c54-921f-dc150ae34f26'
    const apiReview = {
      id: 'api-review-1',
      rating: 4,
      txt: 'A new review saved through the API.',
      createdAt: '2026-12-01T12:00:00.000Z',
      by: { fullname: 'API Reviewer', country: 'Canada' },
    }
    gigService.getById.mockResolvedValue({ ...gig, id: gigId, reviews: [] })
    vi.spyOn(reviewService, 'getByGig').mockResolvedValue([apiReview])

    renderWithRoute(gigId)

    expect(await screen.findByText(apiReview.txt)).toBeInTheDocument()
    expect(reviewService.getByGig).toHaveBeenCalledWith(gigId)
  })
})
