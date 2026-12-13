import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { BusinessEssentials } from './BusinessEssentials'
import { httpService } from '../services/http.service'
import demoGigs from '../data/gigs.json'

// A demo gig in the card shape GET /api/gigs returns (api/_lib/gig-preview.js)
function toApiGig(gig, { rating = 4.9, reviewsCount = 10 } = {}) {
  const { id, title, images, category, price, daysToMake, owner } = gig
  return {
    id,
    title,
    images,
    category,
    price,
    daysToMake,
    owner: { id: owner.id, fullname: owner.fullname, imgUrl: owner.imgUrl, level: owner.level },
    rating,
    reviewsCount,
  }
}

function gigsOf(category) {
  return demoGigs.filter((gig) => gig.category === category)
}

// GET /api/gigs answered from the demo data, best rated first; `extra` adds gigs per category
function mockGigsApi(extra = {}) {
  return vi.spyOn(httpService, 'get').mockImplementation(async (endpoint, params) => {
    if (endpoint !== 'gigs') throw new Error(`Unexpected GET ${endpoint}`)
    const gigs = [
      ...(extra[params.category] ?? []),
      ...gigsOf(params.category).map((gig) => toApiGig(gig)),
    ]
    return { gigs, total: gigs.length, page: 1, pageCount: 1 }
  })
}

function renderSection() {
  render(
    <MemoryRouter>
      <BusinessEssentials />
    </MemoryRouter>,
  )
}

describe('BusinessEssentials', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('opens a card and closes the open one', async () => {
    const user = userEvent.setup()
    mockGigsApi()
    renderSection()
    await screen.findByRole('list', { name: 'Top freelancers' })

    // One open card, two narrow ones
    expect(screen.getByRole('heading', { name: 'Build your product' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Show talent/ })).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: /Create your visuals/ }))

    expect(screen.getByRole('heading', { name: 'Create your visuals' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Build your product' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Build your product/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    // The opened card starts with its first category
    expect(screen.getByRole('button', { name: 'Graphics & Design' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('loads the top sellers of the selected tag', async () => {
    const user = userEvent.setup()
    const [first, second] = gigsOf('ai-services')
    // The same seller twice at the top: they're shown once
    const extra = { 'ai-services': [toApiGig(first), toApiGig({ ...second, owner: first.owner })] }
    const getSpy = mockGigsApi(extra)
    renderSection()
    await screen.findByRole('list', { name: 'Top freelancers' })
    expect(getSpy).toHaveBeenCalledWith('gigs', {
      category: 'programming-tech',
      sortBy: 'recommended',
    })

    await user.click(screen.getByRole('button', { name: 'AI Services' }))

    expect(getSpy).toHaveBeenLastCalledWith('gigs', {
      category: 'ai-services',
      sortBy: 'recommended',
    })
    const sellers = within(
      await screen.findByRole('list', { name: 'Top freelancers' }),
    ).getAllByRole('link')
    expect(sellers).toHaveLength(3)
    expect(sellers[0]).toHaveAttribute('href', `/user/${first.owner.id}`)
    expect(new Set(sellers.map((link) => link.getAttribute('href'))).size).toBe(3)
    expect(sellers[0]).toHaveTextContent(first.owner.fullname)
    expect(sellers[0]).not.toHaveTextContent(first.owner.level)
    expect(sellers[0]).not.toHaveTextContent(/Level|Top Rated|New Seller/)
  })

  it('formats the reviews count like 1.3k', async () => {
    const [gig1, gig2, gig3] = gigsOf('programming-tech').filter(
      (gig, idx, gigs) => gigs.findIndex(({ owner }) => owner.id === gig.owner.id) === idx,
    )
    mockGigsApi({
      'programming-tech': [
        toApiGig(gig1, { rating: 5, reviewsCount: 1300 }),
        toApiGig(gig2, { rating: 4.9, reviewsCount: 581 }),
        toApiGig(gig3, { rating: 4.8, reviewsCount: 5850 }),
      ],
    })
    renderSection()
    const sellers = within(
      await screen.findByRole('list', { name: 'Top freelancers' }),
    ).getAllByRole('listitem')

    expect(sellers[0]).toHaveTextContent('5.0(1.3k)')
    expect(sellers[1]).toHaveTextContent('4.9(581)')
    expect(sellers[2]).toHaveTextContent('4.8(5.8k)')
  })

  it('links Show more talent to the category in explore', async () => {
    const user = userEvent.setup()
    mockGigsApi()
    renderSection()

    expect(screen.getByRole('link', { name: /Show more talent/ })).toHaveAttribute(
      'href',
      '/explore?category=programming-tech',
    )
    await user.click(screen.getByRole('button', { name: /Grow your business/ }))
    await user.click(screen.getByRole('button', { name: 'Business' }))
    expect(screen.getByRole('link', { name: /Show more talent/ })).toHaveAttribute(
      'href',
      '/explore?category=business',
    )
  })

  it('shows an error with Try again, not "no freelancers", when loading fails', async () => {
    const user = userEvent.setup()
    const getSpy = vi.spyOn(httpService, 'get').mockRejectedValueOnce(new Error('Network'))
    renderSection()

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the freelancers.")
    expect(screen.queryByText('No freelancers in this category yet.')).not.toBeInTheDocument()

    getSpy.mockResolvedValue({ gigs: [], total: 0, page: 1, pageCount: 0 })
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No freelancers in this category yet.')).toBeInTheDocument()
  })

  it('ignores the answer of a tag that is no longer selected', async () => {
    const user = userEvent.setup()
    let resolveFirst
    const aiGig = gigsOf('ai-services')[0]
    vi.spyOn(httpService, 'get').mockImplementation((endpoint, { category }) => {
      if (category === 'programming-tech') {
        return new Promise((resolve) => {
          resolveFirst = resolve
        })
      }
      return Promise.resolve({ gigs: [toApiGig(aiGig)], total: 1, page: 1, pageCount: 1 })
    })
    renderSection()
    expect(screen.getByRole('list', { name: 'Loading freelancers' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'AI Services' }))
    await screen.findByRole('link', { name: new RegExp(aiGig.owner.fullname) })
    // The slow programming-tech answer arrives last and changes nothing
    const devGig = gigsOf('programming-tech')[0]
    resolveFirst({ gigs: [toApiGig(devGig)], total: 1, page: 1, pageCount: 1 })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(
      screen.queryByRole('link', { name: new RegExp(devGig.owner.fullname) }),
    ).not.toBeInTheDocument()
  })
})
