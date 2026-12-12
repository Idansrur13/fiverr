import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Routes, Route } from 'react-router-dom'
import { Provider } from 'react-redux'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { GigDetailsPage } from './GigDetailsPage'
import { gigService } from '../services/gig.service'
import { reviewService } from '../services/review.service'
import gigs from '../data/gigs.json'
import { store } from '../store/store'
import { SET_GIG } from '../store/gig.reducer'
import { userService } from '../services/user.service'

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
    query: vi.fn(),
  },
}))

const gig = reviewService.addRating(gigs.find((item) => item.id === 'g101'))
const relatedGig = gigs.find((item) => item.id !== gig.id && item.category === gig.category)
const sellerRelatedGig = gigs.find((item) => item.id !== gig.id && item.owner.id === gig.owner.id)
let intersectionObservers
let scrollIntoViewDescriptor
const packages = [
  {
    id: 'basic',
    tier: 'BASIC',
    title: 'Starter logo',
    price: 40,
    description: 'One logo concept',
    revisions: 1,
    daysToMake: 2,
    features: ['Logo concept'],
  },
  {
    id: 'standard',
    tier: 'STANDARD',
    title: 'Brand logo',
    price: 90,
    description: 'Three logo concepts',
    revisions: 3,
    daysToMake: 4,
    features: ['Logo concept', 'Source files'],
  },
  {
    id: 'premium',
    tier: 'PREMIUM',
    title: 'Full brand',
    price: 150,
    description: 'Full brand identity',
    revisions: 5,
    daysToMake: 6,
    features: ['Logo concept', 'Source files', 'Brand guide'],
  },
]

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
  afterEach(() => {
    if (scrollIntoViewDescriptor) {
      Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollIntoViewDescriptor)
      return
    }
    delete HTMLElement.prototype.scrollIntoView
  })

  beforeEach(() => {
    vi.restoreAllMocks()
    scrollIntoViewDescriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'scrollIntoView',
    )
    vi.clearAllMocks()
    intersectionObservers = []
    globalThis.IntersectionObserver = class {
      constructor(callback) {
        this.callback = callback
        intersectionObservers.push(this)
      }

      observe() {}

      disconnect() {}
    }
    store.dispatch({ type: SET_GIG, gig: null })
    gigService.query.mockResolvedValue([])
    vi.spyOn(userService, 'getById').mockResolvedValue({ gigs: [] })
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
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

  it('uses the gig title style, not the page title style', async () => {
    gigService.getById.mockResolvedValue(gig)

    renderWithRoute('g101')
    const title = await screen.findByRole('heading', { level: 1, name: gig.title })
    expect(title).toHaveClass('gig-page-title')
    expect(title).not.toHaveClass('page-title')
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
    const categoryLink = within(breadcrumbs).getByRole('link', { name: 'Graphics & Design' })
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

    expect(await screen.findByRole('button', { name: /Continue/ })).toBeInTheDocument()
    const sidebar = container.querySelector('.gig-details-sidebar')
    const orderCard = sidebar.querySelector('.order-card')

    expect(orderCard).toBeInTheDocument()
    expect(orderCard.tagName).toBe('DIV')
    expect(sidebar.querySelector('aside')).toBeNull()
  })

  it('renders save and share above the order card in the sidebar', async () => {
    gigService.getById.mockResolvedValue(gig)
    const { container } = renderWithRoute('g101')

    const shareBtn = await screen.findByRole('button', { name: 'Share this Gig' })
    const sidebar = container.querySelector('.gig-details-sidebar')
    const saveBtn = within(sidebar).getByRole('button', { name: 'Save to wishlist' })

    expect(sidebar).toContainElement(shareBtn)
    expect(sidebar.firstElementChild).toContainElement(saveBtn)
    expect(
      shareBtn.compareDocumentPosition(sidebar.querySelector('.order-card')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('opens the share dialog with links to this gig', async () => {
    gigService.getById.mockResolvedValue(gig)
    renderWithRoute('g101')

    await userEvent.click(await screen.findByRole('button', { name: 'Share this Gig' }))

    const dialog = screen.getByRole('dialog', { name: 'Share This Gig' })
    const gigUrl = encodeURIComponent(`${window.location.origin}/gig/${gig.id}`)
    expect(within(dialog).getByRole('link', { name: 'Facebook' })).toHaveAttribute(
      'href',
      `https://www.facebook.com/sharer/sharer.php?u=${gigUrl}`,
    )
  })

  it('renders Compare packages after About the seller', async () => {
    gigService.getById.mockResolvedValue({ ...gig, packages })
    renderWithRoute('g101')

    const compareHeading = await screen.findByRole('heading', { name: 'Compare packages' })
    const aboutSellerHeading = screen.getByRole('heading', {
      name: `Get to know ${gig.owner.fullname}`,
    })

    expect(
      aboutSellerHeading.compareDocumentPosition(compareHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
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
    expect(reviewService.getByGig).toHaveBeenCalledWith(gigId, {
      sort: 'relevant',
      rating: null,
      q: '',
      page: 1,
    })
  })

  it('keeps the stars stats of the whole gig while paging and filtering the reviews', async () => {
    const gigId = 'c174c7b5-393d-4c54-921f-dc150ae34f26'
    const { reviews: _reviews, ...gigWithoutReviews } = gig
    const pageReviews = (from, rating) =>
      Array.from({ length: 5 }, (_, idx) => ({
        id: `api-review-${from + idx}`,
        rating,
        txt: `API review ${from + idx}`,
        by: { fullname: 'API Reviewer' },
      }))
    gigService.getById.mockResolvedValue({
      ...gigWithoutReviews,
      id: gigId,
      rating: 4.7,
      reviewsCount: 23,
      starCounts: { 5: 15, 4: 8, 3: 0, 2: 0, 1: 0 },
    })
    vi.spyOn(reviewService, 'getByGig').mockImplementation((id, { rating, page }) =>
      Promise.resolve({
        reviews: pageReviews(page * 10 + (rating || 0) * 100, rating || 5),
        total: rating === 4 ? 8 : 23,
        hasMore: true,
      }),
    )
    const expectWholeGigStats = () => {
      expect(screen.getByRole('heading', { name: '23 reviews for this Gig' })).toBeInTheDocument()
      expect(screen.getByRole('img', { name: 'Rated 4.7 out of 5' })).toBeInTheDocument()
      expect(screen.getByRole('progressbar', { name: '5 star reviews' })).toHaveAttribute(
        'aria-valuenow',
        '15',
      )
      expect(screen.getByRole('progressbar', { name: '4 star reviews' })).toHaveAttribute(
        'aria-valuenow',
        '8',
      )
    }

    renderWithRoute(gigId)
    expect(await screen.findByText('API review 10')).toBeInTheDocument()
    expectWholeGigStats()

    fireEvent.click(screen.getByRole('button', { name: 'Show More Reviews' }))
    expect(await screen.findByText('API review 20')).toBeInTheDocument()
    expectWholeGigStats()

    fireEvent.click(screen.getByRole('button', { name: /4 Stars/ }))
    expect(await screen.findByText('API review 410')).toBeInTheDocument()
    expectWholeGigStats()
  })

  it('resets the sort and the star filter when opening another gig', async () => {
    const otherGig = gigs.find((item) => item.id !== gig.id && item.reviews?.length)
    gigService.getById.mockImplementation((id) =>
      Promise.resolve(reviewService.addRating(gigs.find((item) => item.id === id))),
    )
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/gig/g101']}>
          <Link to={`/gig/${otherGig.id}`}>Open other gig</Link>
          <Routes>
            <Route path="/gig/:gigId" element={<GigDetailsPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )
    expect(await screen.findByRole('heading', { name: gig.title })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /1 Star/ }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort By' }), {
      target: { value: 'recent' },
    })
    expect(screen.getByRole('button', { name: /1 Star/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('combobox', { name: 'Sort By' })).toHaveValue('recent')

    fireEvent.click(screen.getByRole('link', { name: 'Open other gig' }))

    expect(await screen.findByRole('heading', { name: otherGig.title })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /1 Star/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('combobox', { name: 'Sort By' })).toHaveValue('relevant')
  })

  it('shows the rating, the reviews count and the stars from the gig', async () => {
    const gigId = 'c174c7b5-393d-4c54-921f-dc150ae34f26'
    const { reviews: _reviews, ...gigWithoutReviews } = gig
    gigService.getById.mockResolvedValue({
      ...gigWithoutReviews,
      id: gigId,
      rating: 4.8,
      reviewsCount: 1234,
      starCounts: { 5: 1100, 4: 100, 3: 30, 2: 4, 1: 0 },
    })
    vi.spyOn(reviewService, 'getByGig').mockResolvedValue([])

    renderWithRoute(gigId)

    expect(await screen.findByText('(1,234 reviews)')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '1,234 reviews for this Gig' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Rated 4.8 out of 5' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: '5 star reviews' })).toHaveAttribute(
      'aria-valuenow',
      '1100',
    )
  })

  it('scrolls to the top when navigating to another gig', async () => {
    gigService.getById.mockImplementation((id) =>
      Promise.resolve(gigs.find((item) => item.id === id)),
    )
    gigService.query.mockResolvedValue([relatedGig])
    userService.getById.mockResolvedValue({ gigs: [sellerRelatedGig] })
    renderWithRoute('g101')
    expect(await screen.findByRole('heading', { name: gig.title })).toBeInTheDocument()

    const sellerCarousel = await screen.findByRole('region', {
      name: `More services by ${gig.owner.fullname}`,
    })
    act(() => {
      intersectionObservers.forEach((observer) => observer.callback([{ isIntersecting: true }]))
    })
    expect(userService.getById).toHaveBeenCalledWith(gig.owner.id)
    await userEvent.click(
      await within(sellerCarousel).findByRole('link', { name: sellerRelatedGig.title }),
    )

    expect(await screen.findByRole('heading', { name: sellerRelatedGig.title })).toBeInTheDocument()
    await waitFor(() => {
      expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'auto' })
    })
  })

  it('hides Compare packages for a gig with one package', async () => {
    gigService.getById.mockResolvedValue({ ...gig, packages: [packages[0]] })
    renderWithRoute('g101')

    expect(await screen.findByRole('heading', { name: gig.title })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Compare packages' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tablist', { name: 'Packages' })).not.toBeInTheDocument()
  })

  it('selects the package in the order card from the table', async () => {
    const scrollIntoView = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })
    gigService.getById.mockResolvedValue({ ...gig, packages })
    renderWithRoute('g101')

    expect(await screen.findByRole('heading', { name: 'Compare packages' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Select Premium' }))

    expect(await screen.findByRole('tab', { name: 'Premium' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  })
})
