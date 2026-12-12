import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { SellerOrdersPage } from './SellerOrdersPage'
import { store } from '../store/store'
import { SET_ORDERS } from '../store/order.reducer'
import { userService } from '../services/user.service'
import { orderService } from '../services/order.service'

const seller = userService.getLoggedinUser()

function makeOrder({ id, buyerName, sellerId = seller.id, status = 'PENDING', createdAt }) {
  return {
    id,
    buyer: { id: `buyer-${id}`, fullname: buyerName, imgUrl: '' },
    seller: { id: sellerId, fullname: 'Guest Seller', imgUrl: '' },
    gig: { id: `gig-${id}`, title: `Gig ${id}`, imgUrl: '' },
    price: 45,
    status,
    createdAt,
    dueAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
  }
}

const testOrders = [
  makeOrder({ id: 'old', buyerName: 'Old Buyer', createdAt: 1768003200000 }),
  makeOrder({
    id: 'new',
    buyerName: 'New Buyer',
    status: 'IN_PROGRESS',
    createdAt: 1768608000000,
  }),
  makeOrder({
    id: 'newest',
    buyerName: 'Newest Buyer',
    createdAt: 1769212800000,
  }),
  makeOrder({
    id: 'other-seller',
    buyerName: 'Other Seller Buyer',
    sellerId: 'u999',
    createdAt: 1769817600000,
  }),
  makeOrder({
    id: 'delivered',
    buyerName: 'Delivered Buyer',
    status: 'DELIVERED',
    createdAt: 1770422400000,
  }),
  makeOrder({
    id: 'completed',
    buyerName: 'Completed Buyer',
    status: 'COMPLETED',
    createdAt: 1771027200000,
  }),
]

function renderPage() {
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <SellerOrdersPage />
        <LocationOutput />
      </MemoryRouter>
    </Provider>,
  )
}

function LocationOutput() {
  const location = useLocation()
  return <output data-testid="location-search">{location.search}</output>
}

async function findBuyerInTable(name) {
  const table = await screen.findByRole('table')
  return within(table).findByText(name)
}

describe('SellerOrdersPage', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('orderDB', JSON.stringify(testOrders))
    store.dispatch({ type: SET_ORDERS, orders: [] })
    vi.spyOn(orderService, 'query').mockImplementation(async ({ sellerId }) =>
      testOrders.filter((order) => order.seller.id === sellerId),
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows only the orders of the logged in seller', async () => {
    renderPage()

    const table = await screen.findByRole('table')
    expect(await within(table).findByText('Newest Buyer')).toBeInTheDocument()
    expect(within(table).queryByText('Other Seller Buyer')).not.toBeInTheDocument()
  })

  it('uses the shared page title style', async () => {
    renderPage()

    await screen.findByRole('table')
    expect(screen.getByRole('heading', { level: 1, name: 'Manage Orders' })).toHaveClass(
      'page-title',
    )
  })

  it('filters orders by the selected status tab', async () => {
    const user = userEvent.setup()
    renderPage()
    await findBuyerInTable('Newest Buyer')

    await user.click(screen.getByRole('tab', { name: 'Delivered 1' }))

    expect(screen.getByRole('tab', { name: 'Delivered 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    const table = screen.getByRole('table')
    expect(within(table).getByText('Delivered Buyer')).toBeInTheDocument()
    expect(within(table).queryByText('Newest Buyer')).not.toBeInTheDocument()
  })

  it('shows the count next to each tab', async () => {
    renderPage()

    expect(await screen.findByRole('tab', { name: 'Active 3' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Late 0' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Delivered 1' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Completed 1' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Cancelled 0' })).toBeInTheDocument()
  })

  it('keeps the selected tab in the url', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('tab', { name: 'Active 3' })

    await user.click(screen.getByRole('tab', { name: 'Completed 1' }))

    expect(screen.getByTestId('location-search')).toHaveTextContent('?tab=completed')
  })

  it('sorts orders from newest to oldest', async () => {
    renderPage()

    const table = await screen.findByRole('table')
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Newest Buyer'),
      expect.stringContaining('New Buyer'),
      expect.stringContaining('Old Buyer'),
    ])
  })

  it('renders an empty state for a tab without orders', async () => {
    const user = userEvent.setup()
    renderPage()
    await findBuyerInTable('Newest Buyer')

    await user.click(screen.getByRole('tab', { name: 'Cancelled 0' }))

    expect(screen.getByText('No cancelled orders to show')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('does not update the store when orders finish loading after unmount', async () => {
    let resolveOrders
    orderService.query.mockReturnValue(
      new Promise((resolve) => {
        resolveOrders = resolve
      }),
    )
    const { unmount } = renderPage()
    unmount()

    await act(async () => {
      resolveOrders(testOrders)
    })

    expect(store.getState().orderModule.orders).toEqual([])
  })
})
