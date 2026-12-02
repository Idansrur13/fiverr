import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useParams } from 'react-router-dom'
import { Provider } from 'react-redux'
import { SellerGigsPage } from './SellerGigsPage'
import { gigService } from '../services/gig.service'
import { store } from '../store/store'
import { SET_GIGS } from '../store/gig.reducer'

function makeGig({ id, title, price, status, ordersCount = 0 }) {
  return {
    id,
    title,
    price,
    daysToMake: 3,
    category: 'graphics-design',
    images: [`https://picsum.photos/seed/${id}/800/500`],
    status,
    ordersCount,
  }
}

const testGigs = [
  makeGig({
    id: 'g1',
    title: 'I will design your logo',
    price: 45,
    status: 'ACTIVE',
    ordersCount: 2,
  }),
  makeGig({ id: 'g2', title: 'I will build your website', price: 300, status: 'ACTIVE' }),
  makeGig({ id: 'g3', title: 'I will write your blog posts', price: 30, status: 'DRAFT' }),
]

function EditPageStub() {
  const { gigId } = useParams()
  return <h1>Editing {gigId}</h1>
}

function renderPage() {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/seller/gigs']}>
        <Routes>
          <Route path="/seller/gigs" element={<SellerGigsPage />} />
          <Route path="/seller/gigs/:gigId/edit" element={<EditPageStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

async function findGigRow(title) {
  const titleLink = await screen.findByRole('link', { name: title })
  return titleLink.closest('tr')
}

describe('SellerGigsPage', () => {
  beforeEach(() => {
    vi.spyOn(gigService, 'querySellerGigs').mockResolvedValue(testGigs)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the gigs of the logged in seller with their orders count', async () => {
    renderPage()

    const logoRow = await findGigRow('I will design your logo')
    expect(screen.getByRole('link', { name: 'I will build your website' })).toBeInTheDocument()

    expect(logoRow.querySelector('img')).toHaveAttribute('src', testGigs[0].images[0])
    expect(within(logoRow).getByText('$45')).toBeInTheDocument()
    expect(within(logoRow).getByText('2')).toBeInTheDocument()
    expect(gigService.querySellerGigs).toHaveBeenCalledTimes(1)
  })

  it('shows an error and no other gigs when the gigs cannot be loaded', async () => {
    store.dispatch({
      type: SET_GIGS,
      gigs: [makeGig({ id: 'g9', title: 'An Explore gig', price: 10, status: 'ACTIVE' })],
    })
    gigService.querySellerGigs.mockRejectedValue(new Error('Network Error'))
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your gigs, please try again',
    )
    expect(screen.queryByText('An Explore gig')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Active 0' })).toBeInTheDocument()
  })

  it('filters gigs by the selected status tab', async () => {
    const user = userEvent.setup()
    renderPage()
    await findGigRow('I will design your logo')

    await user.click(screen.getByRole('tab', { name: /Draft/ }))
    expect(screen.getByRole('tab', { name: /Draft/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('link', { name: 'I will write your blog posts' })).toBeInTheDocument()
    expect(screen.queryByText('I will design your logo')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /Paused/ }))
    expect(screen.getByText('No paused gigs to show')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows the count of gigs in each tab', async () => {
    renderPage()

    expect(await screen.findByRole('tab', { name: 'Active 2' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Draft 1' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Paused 0' })).toBeInTheDocument()
  })

  it('links Create a new gig to the new gig page', async () => {
    renderPage()

    expect(await screen.findByRole('link', { name: 'Create a new gig' })).toHaveAttribute(
      'href',
      '/seller/gigs/new',
    )
  })

  it('navigates to edit when Edit is clicked', async () => {
    const user = userEvent.setup()
    renderPage()

    const logoRow = await findGigRow('I will design your logo')
    await user.click(within(logoRow).getByRole('link', { name: 'Edit' }))

    expect(await screen.findByRole('heading', { name: 'Editing g1' })).toBeInTheDocument()
  })

  it('removes a gig after confirming delete', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const removeSpy = vi.spyOn(gigService, 'remove').mockResolvedValue({ id: 'g1' })
    const user = userEvent.setup()
    renderPage()

    const logoRow = await findGigRow('I will design your logo')
    await user.click(within(logoRow).getByRole('button', { name: 'Delete' }))

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(removeSpy).toHaveBeenCalledWith('g1')
    await waitFor(() => {
      expect(screen.queryByText('I will design your logo')).not.toBeInTheDocument()
    })
    expect(screen.getByRole('tab', { name: 'Active 1' })).toBeInTheDocument()
  })

  it('keeps the gig and shows an error when delete fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(gigService, 'remove').mockRejectedValue(new Error('Request failed'))
    const user = userEvent.setup()
    renderPage()

    const logoRow = await findGigRow('I will design your logo')
    await user.click(within(logoRow).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not delete the gig, please try again',
    )
    expect(screen.getByRole('link', { name: 'I will design your logo' })).toBeInTheDocument()
  })

  it('keeps the gig when delete is cancelled', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const removeSpy = vi.spyOn(gigService, 'remove')
    const user = userEvent.setup()
    renderPage()

    const logoRow = await findGigRow('I will design your logo')
    await user.click(within(logoRow).getByRole('button', { name: 'Delete' }))

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(removeSpy).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'I will design your logo' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Active 2' })).toBeInTheDocument()
  })
})
