import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { GigEditPage } from './GigEditPage'
import { gigService } from '../services/gig.service'
import { store } from '../store/store'
import { SET_GIGS } from '../store/gig.reducer'

const categories = [{ id: 'c1', name: 'Graphics & Design', slug: 'graphics-design' }]

function makePackage(tier, price) {
  return {
    tier,
    title: `${tier} logo`,
    description: '',
    price,
    daysToMake: 3,
    revisions: 1,
    features: [],
  }
}

const existingGig = {
  id: 'gig-1',
  title: 'I will design a modern logo',
  category: 'graphics-design',
  description: 'Two concepts to choose from',
  tags: ['logo'],
  images: [],
  status: 'ACTIVE',
  packages: [makePackage('BASIC', 25), makePackage('STANDARD', 60), makePackage('PREMIUM', 150)],
}

function renderPage(path) {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/seller/gigs/new" element={<GigEditPage />} />
        <Route path="/seller/gigs/:gigId/edit" element={<GigEditPage />} />
        <Route path="/seller/gigs" element={<h1>My Gigs</h1>} />
      </Routes>
    </MemoryRouter>,
  )
  return user
}

describe('GigEditPage', () => {
  beforeEach(() => {
    vi.spyOn(gigService, 'queryCategories').mockResolvedValue(categories)
    vi.spyOn(gigService, 'getSellerGig').mockResolvedValue(existingGig)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows an empty form with the categories for a new gig', async () => {
    renderPage('/seller/gigs/new')

    expect(screen.getByRole('heading', { name: 'Create a new gig' })).toBeInTheDocument()
    expect(await screen.findByRole('option', { name: 'Graphics & Design' })).toBeInTheDocument()
    expect(screen.getByLabelText('Gig title')).toHaveValue('')
    expect(gigService.getSellerGig).not.toHaveBeenCalled()
  })

  it('uses the shared page title style', async () => {
    renderPage('/seller/gigs/new')

    expect(screen.getByRole('heading', { level: 1, name: 'Create a new gig' })).toHaveClass(
      'page-title',
    )
    expect(await screen.findByRole('option', { name: 'Graphics & Design' })).toBeInTheDocument()
  })

  it('loads the gig, saves it with its id and navigates to /seller/gigs', async () => {
    const savedGig = { ...existingGig, title: 'I will design a minimalist logo' }
    const saveSpy = vi.spyOn(gigService, 'save').mockResolvedValue(savedGig)
    store.dispatch({ type: SET_GIGS, gigs: [existingGig] })
    const user = renderPage('/seller/gigs/gig-1/edit')

    const titleInput = await screen.findByLabelText('Gig title')
    expect(screen.getByRole('heading', { name: 'Edit gig' })).toBeInTheDocument()
    expect(gigService.getSellerGig).toHaveBeenCalledWith('gig-1')
    expect(titleInput).toHaveValue('I will design a modern logo')

    await user.clear(titleInput)
    await user.type(titleInput, 'I will design a minimalist logo')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('heading', { name: 'My Gigs' })).toBeInTheDocument()
    expect(saveSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'gig-1',
        title: 'I will design a minimalist logo',
        packages: expect.arrayContaining([
          expect.objectContaining({ tier: 'PREMIUM', price: 150 }),
        ]),
      }),
    )
    expect(store.getState().gigModule.gigs).toEqual([savedGig])
  })

  it('shows the error from the server when saving fails', async () => {
    const err = Object.assign(new Error('Request failed with status code 403'), {
      response: { data: { error: 'Only sellers can create gigs' } },
    })
    vi.spyOn(gigService, 'save').mockRejectedValue(err)
    const user = renderPage('/seller/gigs/gig-1/edit')

    await screen.findByLabelText('Gig title')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Only sellers can create gigs')
    expect(screen.getByRole('heading', { name: 'Edit gig' })).toBeInTheDocument()
  })

  it('shows Gig not found for a gig the seller does not have', async () => {
    gigService.getSellerGig.mockRejectedValue(
      Object.assign(new Error('Request failed with status code 404'), {
        response: { status: 404 },
      }),
    )
    renderPage('/seller/gigs/no-such-gig/edit')

    expect(await screen.findByRole('alert')).toHaveTextContent('Gig not found')
    expect(screen.getByRole('link', { name: 'Back to my gigs' })).toHaveAttribute(
      'href',
      '/seller/gigs',
    )
    expect(screen.queryByLabelText('Gig title')).not.toBeInTheDocument()
  })
})
