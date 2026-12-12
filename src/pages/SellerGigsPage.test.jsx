import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useParams } from 'react-router-dom'
import { Provider } from 'react-redux'
import { SellerGigsPage } from './SellerGigsPage'
import { gigService } from '../services/gig.service'
import { store } from '../store/store'
import { SET_GIGS } from '../store/gig.reducer'

function makeGig({ id, title, price, status, ordersCount = 0, cancelledCount = 0 }) {
  return {
    id,
    title,
    price,
    daysToMake: 3,
    category: 'graphics-design',
    images: [`https://picsum.photos/seed/${id}/800/500`],
    status,
    ordersCount,
    cancelledCount,
  }
}

const testGigs = [
  makeGig({
    id: 'g1',
    title: 'I will design your logo',
    price: 45,
    status: 'ACTIVE',
    ordersCount: 2,
    cancelledCount: 1,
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

async function chooseAction(user, title, action) {
  await findGigRow(title)
  await user.click(screen.getByRole('button', { name: `Actions for ${title}` }))
  await user.click(screen.getByRole('menuitem', { name: action }))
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
    expect(within(logoRow).getByText('1')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Cancellations' })).toBeInTheDocument()
    expect(gigService.querySellerGigs).toHaveBeenCalledTimes(1)
  })

  it('uses the shared page title style', async () => {
    renderPage()

    await findGigRow('I will design your logo')
    expect(screen.getByRole('heading', { level: 1, name: 'My Gigs' })).toHaveClass('page-title')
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
    expect(screen.getByRole('link', { name: 'Create a gig' })).toHaveAttribute(
      'href',
      '/seller/gigs/new',
    )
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

    await chooseAction(user, 'I will design your logo', 'Edit')

    expect(await screen.findByRole('heading', { name: 'Editing g1' })).toBeInTheDocument()
  })

  it('removes a gig after confirming delete', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const removeSpy = vi.spyOn(gigService, 'remove').mockResolvedValue({ id: 'g1' })
    const user = userEvent.setup()
    renderPage()

    await chooseAction(user, 'I will design your logo', 'Delete')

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

    await chooseAction(user, 'I will design your logo', 'Delete')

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

    await chooseAction(user, 'I will design your logo', 'Delete')

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(removeSpy).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'I will design your logo' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Active 2' })).toBeInTheDocument()
  })

  it('moves a paused gig to the Paused tab', async () => {
    const setStatusSpy = vi
      .spyOn(gigService, 'setSellerGigStatus')
      .mockImplementation(async (gigId, status) => ({
        ...testGigs.find((gig) => gig.id === gigId),
        status,
      }))
    const user = userEvent.setup()
    renderPage()

    await chooseAction(user, 'I will design your logo', 'Pause')

    expect(setStatusSpy).toHaveBeenCalledWith('g1', 'PAUSED')
    expect(await screen.findByRole('tab', { name: 'Active 1' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Paused 1' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('"I will design your logo" is paused')
    expect(screen.queryByRole('link', { name: 'I will design your logo' })).not.toBeInTheDocument()
    expect(gigService.querySellerGigs).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('tab', { name: /Paused/ }))
    await chooseAction(user, 'I will design your logo', 'Activate')

    expect(setStatusSpy).toHaveBeenLastCalledWith('g1', 'ACTIVE')
    expect(await screen.findByRole('tab', { name: 'Active 2' })).toBeInTheDocument()
    expect(screen.getByText('No paused gigs to show')).toBeInTheDocument()
  })

  it('shows the reason when a gig cannot be activated', async () => {
    vi.spyOn(gigService, 'setSellerGigStatus').mockRejectedValue({
      response: { status: 400, data: { error: 'Add a Basic package before activating the gig' } },
    })
    const user = userEvent.setup()
    renderPage()
    await findGigRow('I will design your logo')

    await user.click(screen.getByRole('tab', { name: /Draft/ }))
    await chooseAction(user, 'I will write your blog posts', 'Activate')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Add a Basic package before activating the gig',
    )
    expect(screen.getByRole('tab', { name: 'Draft 1' })).toBeInTheDocument()
  })

  it('suggests pausing when a gig with orders cannot be deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(gigService, 'remove').mockRejectedValue({
      response: { status: 409, data: { error: 'A gig that has orders cannot be deleted' } },
    })
    const setStatusSpy = vi
      .spyOn(gigService, 'setSellerGigStatus')
      .mockResolvedValue({ ...testGigs[0], status: 'PAUSED' })
    const user = userEvent.setup()
    renderPage()

    await chooseAction(user, 'I will design your logo', 'Delete')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      `"I will design your logo" has orders, so it can't be deleted. You can pause it instead`,
    )
    expect(screen.getByRole('link', { name: 'I will design your logo' })).toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Pause gig' }))

    expect(setStatusSpy).toHaveBeenCalledWith('g1', 'PAUSED')
    expect(await screen.findByRole('tab', { name: 'Paused 1' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
