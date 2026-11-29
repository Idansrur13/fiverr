import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { GigEditPage } from './GigEditPage'
import { gigService } from '../services/gig.service'
import { store } from '../store/store'

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/seller/gigs/new']}>
      <Routes>
        <Route path="/seller/gigs/new" element={<GigEditPage />} />
        <Route path="/seller/gigs" element={<h1>My Gigs</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function fillAndSave(user) {
  await user.type(screen.getByLabelText('Gig title'), 'I will design your logo')
  await user.type(screen.getByLabelText('Price ($)'), '25')
  await user.click(screen.getByRole('button', { name: 'Save' }))
}

describe('GigEditPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('saves the new gig with a basic package and navigates to /seller/gigs', async () => {
    const savedGig = { id: 'new-gig-id', title: 'I will design your logo', price: 25 }
    const saveSpy = vi.spyOn(gigService, 'save').mockResolvedValue(savedGig)
    const user = userEvent.setup()
    renderPage()

    await fillAndSave(user)

    expect(await screen.findByRole('heading', { name: 'My Gigs' })).toBeInTheDocument()
    const { category, images, status, packages } = gigService.getEmptyGig()
    expect(saveSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'I will design your logo',
        category,
        images,
        status,
        packages: [{ ...packages[0], price: 25 }],
      }),
    )
    expect(store.getState().gigModule.gigs).toContainEqual(savedGig)
  })

  it('shows the error from the server when saving fails', async () => {
    const err = Object.assign(new Error('Request failed with status code 403'), {
      response: { data: { error: 'Only sellers can create gigs' } },
    })
    vi.spyOn(gigService, 'save').mockRejectedValue(err)
    const user = userEvent.setup()
    renderPage()

    await fillAndSave(user)

    expect(await screen.findByText('Only sellers can create gigs')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Create a new gig' })).toBeInTheDocument()
  })
})
