import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RelatedGigs } from './RelatedGigs'
import { gigService } from '../services/gig.service'
import { userService } from '../services/user.service'
import { httpService } from '../services/http.service'

vi.mock('./GigPreview', () => ({
  GigPreview: ({ gig }) => (
    <article className="gig-preview">
      <a href={`/gig/${gig.id}`}>{gig.title}</a>
    </article>
  ),
}))

const currentGig = {
  id: 'current-gig',
  title: 'Current gig',
  category: 'graphics-design',
  owner: { id: 'seller-1', fullname: 'Seller One' },
}

const sellerGigs = [
  { id: 'seller-gig', title: 'Seller service', status: 'ACTIVE', owner: currentGig.owner },
  { id: 'current-gig', title: 'Current gig', status: 'ACTIVE', owner: currentGig.owner },
  { id: 'inactive-gig', title: 'Inactive gig', status: 'PAUSED', owner: currentGig.owner },
]

let observers

function mockIntersectionObserver({ triggerOnObserve = false } = {}) {
  observers = []
  globalThis.IntersectionObserver = vi.fn(function (callback) {
    this.callback = callback
    this.observe = vi.fn((element) => {
      if (triggerOnObserve) {
        callback([{ isIntersecting: true, target: element }])
      }
    })
    this.disconnect = vi.fn()
    observers.push(this)
  })
}

async function triggerObservers() {
  await act(async () => {
    for (const observer of observers) {
      observer.callback([{ isIntersecting: true }])
    }
  })
}

function renderRelatedGigs(gig = currentGig) {
  return render(
    <MemoryRouter>
      <RelatedGigs gig={gig} />
    </MemoryRouter>,
  )
}

describe('RelatedGigs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIntersectionObserver()
    vi.spyOn(userService, 'getById').mockResolvedValue({ gigs: sellerGigs })
    vi.spyOn(gigService, 'query').mockResolvedValue([
      ...sellerGigs,
      ...Array.from({ length: 12 }, (_, index) => ({
        id: `category-gig-${index}`,
        title: `Category gig ${index}`,
        status: 'ACTIVE',
        owner: { id: `seller-${index + 2}`, fullname: `Seller ${index + 2}` },
      })),
    ])
  })

  afterEach(() => {
    cleanup()
    delete globalThis.IntersectionObserver
    vi.restoreAllMocks()
  })

  it('loads the seller and category carousels when they enter the viewport', async () => {
    renderRelatedGigs()

    expect(observers).toHaveLength(2)
    expect(userService.getById).not.toHaveBeenCalled()
    expect(gigService.query).not.toHaveBeenCalled()

    await triggerObservers()

    expect(userService.getById).toHaveBeenCalledWith('seller-1')
    expect(await screen.findByText('Seller service')).toBeInTheDocument()
    expect(userService.getById).toHaveBeenCalledWith('seller-1')
    expect(gigService.query).toHaveBeenCalledWith({ category: 'graphics-design' })
  })

  it('filters the current gig, same-seller category gigs, and inactive gigs', async () => {
    renderRelatedGigs()
    await triggerObservers()

    const sellerCarousel = await screen.findByRole('region', {
      name: 'More services by Seller One',
    })
    expect(within(sellerCarousel).getByText('Seller service')).toBeInTheDocument()
    expect(within(sellerCarousel).queryByText('Current gig')).not.toBeInTheDocument()
    expect(within(sellerCarousel).queryByText('Inactive gig')).not.toBeInTheDocument()

    const categoryCarousel = await screen.findByRole('region', {
      name: 'People who viewed this service also viewed',
    })
    expect(within(categoryCarousel).queryByText('Current gig')).not.toBeInTheDocument()
    expect(within(categoryCarousel).queryByText('Seller service')).not.toBeInTheDocument()
    expect(within(categoryCarousel).queryByText('Category gig 0')).toBeInTheDocument()
    expect(within(categoryCarousel).queryByText('Category gig 9')).toBeInTheDocument()
    expect(within(categoryCarousel).queryByText('Category gig 10')).not.toBeInTheDocument()
  })

  it('hides the seller carousel when there are no other active gigs', async () => {
    userService.getById.mockResolvedValue({
      gigs: [{ ...currentGig, status: 'ACTIVE' }],
    })
    renderRelatedGigs()
    await triggerObservers()

    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: 'More services by Seller One' }),
      ).not.toBeInTheDocument()
    })
  })

  it('surfaces a load error instead of showing an empty carousel', async () => {
    userService.getById.mockRejectedValue(new Error('Network unavailable'))
    renderRelatedGigs()
    await triggerObservers()

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load related services.')
  })

  it('loads immediately when IntersectionObserver is unavailable', async () => {
    delete globalThis.IntersectionObserver
    vi.spyOn(userService, 'getById').mockResolvedValue({ gigs: [sellerGigs[0]] })

    renderRelatedGigs()

    expect(await screen.findByText('Seller service')).toBeInTheDocument()
    expect(userService.getById).toHaveBeenCalledWith('seller-1')
  })

  it('hides the previous arrow at the start of the related gigs', async () => {
    mockIntersectionObserver({ triggerOnObserve: true })
    renderRelatedGigs()
    const carousel = await screen.findByRole('region', {
      name: 'People who viewed this service also viewed',
    })

    await within(carousel).findByText('Category gig 0')
    expect(
      within(carousel).queryByRole('button', { name: 'Previous gigs' }),
    ).not.toBeInTheDocument()
  })

  it('shows the next arrow when there are more gigs to scroll to', async () => {
    mockIntersectionObserver({ triggerOnObserve: true })
    const scrollWidth = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(900)
    const clientWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
    renderRelatedGigs()
    const carousel = await screen.findByRole('region', {
      name: 'People who viewed this service also viewed',
    })
    await within(carousel).findByText('Category gig 0')
    window.dispatchEvent(new Event('resize'))

    expect(await within(carousel).findByRole('button', { name: 'Next gigs' })).toBeInTheDocument()
    expect(
      within(carousel).queryByRole('button', { name: 'Previous gigs' }),
    ).not.toBeInTheDocument()

    scrollWidth.mockRestore()
    clientWidth.mockRestore()
  })

  it('shows the other gigs of a seller from the DB instead of the error', async () => {
    const dbSeller = {
      id: 'd738356c-ef63-5b1b-95d2-e67eede4aec0',
      fullname: 'Ravi King',
    }
    const dbGig = {
      id: '11111111-1111-4111-8111-111111111111',
      title: 'Ravi current gig',
      category: 'graphics-design',
      owner: dbSeller,
    }
    // The real getById, so the request goes through the API
    userService.getById.mockRestore()
    const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue({
      ...dbSeller,
      gigs: [
        { ...dbGig, status: 'ACTIVE' },
        {
          id: '22222222-2222-4222-8222-222222222222',
          title: 'Ravi other gig',
          status: 'ACTIVE',
          owner: dbSeller,
        },
      ],
    })

    renderRelatedGigs(dbGig)
    await triggerObservers()

    const sellerCarousel = await screen.findByRole('region', {
      name: 'More services by Ravi King',
    })
    expect(getSpy).toHaveBeenCalledWith(`users/${dbSeller.id}`)
    expect(await within(sellerCarousel).findByText('Ravi other gig')).toBeInTheDocument()
    expect(within(sellerCarousel).queryByText('Ravi current gig')).not.toBeInTheDocument()
    expect(within(sellerCarousel).queryByRole('alert')).not.toBeInTheDocument()
  })
})
