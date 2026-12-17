import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { BuyerOrdersPage } from './BuyerOrdersPage'
import { SellerOrdersPage } from './SellerOrdersPage'
import { store } from '../store/store'
import { SET_ORDERS } from '../store/order.reducer'
import { orderService } from '../services/order.service'
import { userService } from '../services/user.service'

const order = {
  id: 'order-1',
  buyer: { id: 'u201', fullname: 'Liam Brooks', imgUrl: '' },
  seller: { id: 'u100', fullname: 'Guest Seller', imgUrl: '' },
  gig: { id: 'g1', title: 'Logo design', imgUrl: '' },
  price: 45,
  serviceFee: 2.48,
  total: 47.48,
  status: 'PENDING',
  requirements: 'Initial buyer requirements.',
  requirementFiles: [],
  requirementsAt: '2026-11-20T12:00:00.000Z',
  createdAt: 1768003200000,
  dueAt: Date.now() + 24 * 60 * 60 * 1000,
}

function renderOrdersPage(page) {
  return render(
    <Provider store={store}>
      <MemoryRouter>{page}</MemoryRouter>
    </Provider>,
  )
}

describe('Orders pages', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    store.dispatch({ type: SET_ORDERS, orders: [] })
  })

  it('moves an updated seller order to its new status tab and persists the status', async () => {
    vi.spyOn(orderService, 'query').mockResolvedValue([order])
    vi.spyOn(orderService, 'updateStatus').mockResolvedValue({ ...order, status: 'IN_PROGRESS' })
    const user = userEvent.setup()
    renderOrdersPage(<SellerOrdersPage />)

    const pendingRow = await screen.findByRole('row', { name: /Logo design/ })
    await user.click(within(pendingRow).getByRole('button', { name: 'Approve' }))

    expect(await screen.findByRole('heading', { name: 'Active orders' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Active 1' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('row', { name: /Logo design/ })).toHaveTextContent('In progress')
    expect(orderService.updateStatus).toHaveBeenCalledWith('order-1', 'IN_PROGRESS')
  })

  it('shows the updated order status in the buyer order list and status tab', async () => {
    vi.spyOn(userService, 'getLoggedinUser').mockReturnValue({ id: 'u100' })
    vi.spyOn(orderService, 'query').mockResolvedValue([
      { ...order, buyer: { id: 'u100' }, status: 'DELIVERED' },
    ])
    const user = userEvent.setup()
    renderOrdersPage(<BuyerOrdersPage />)

    await user.click(await screen.findByRole('tab', { name: 'Delivered 1' }))
    const deliveredRow = await screen.findByRole('row', { name: /Logo design/ })
    expect(within(deliveredRow).getByText('Delivered')).toBeInTheDocument()

    expect(screen.getByRole('heading', { name: 'Delivered orders' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Delivered 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
})
