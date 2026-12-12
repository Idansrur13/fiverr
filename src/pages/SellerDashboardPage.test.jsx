import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SellerDashboardPage } from './SellerDashboardPage'
import { sellerService } from '../services/seller.service'

function makeOrder(id, { title, buyerName, price, status }) {
  return {
    id,
    price,
    status,
    createdAt: '2026-11-20T10:00:00.000Z',
    buyer: { id: `buyer-${id}`, fullname: buyerName, imgUrl: '' },
    gig: { id: `gig-${id}`, title, imgUrl: `https://picsum.photos/seed/${id}/800/500` },
  }
}

const stats = {
  netIncome: 1265.5,
  expectedIncome: 49.99,
  activeOrders: 3,
  completedOrders: 12,
  rating: 4.8,
  reviewsCount: 10,
  latestOrders: [
    makeOrder('o1', {
      title: 'I will design your logo',
      buyerName: 'Liam Brooks',
      price: 45,
      status: 'IN_PROGRESS',
    }),
    makeOrder('o2', {
      title: 'I will build your website',
      buyerName: 'Noa Levi',
      price: 300,
      status: 'COMPLETED',
    }),
  ],
}

const emptyStats = {
  netIncome: 0,
  expectedIncome: 0,
  activeOrders: 0,
  completedOrders: 0,
  rating: null,
  reviewsCount: 0,
  latestOrders: [],
}

function renderPage() {
  render(
    <MemoryRouter>
      <SellerDashboardPage />
    </MemoryRouter>,
  )
}

function getStatCard(label) {
  return screen.getByText(label).closest('li')
}

describe('SellerDashboardPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the stat cards', async () => {
    vi.spyOn(sellerService, 'getStats').mockResolvedValue(stats)
    renderPage()

    expect(await screen.findByRole('list', { name: 'Business summary' })).toBeInTheDocument()
    expect(within(getStatCard('Net income')).getByText('$1,265.50')).toBeInTheDocument()
    expect(within(getStatCard('Expected income')).getByText('$49.99')).toBeInTheDocument()
    expect(within(getStatCard('Active orders')).getByText('3')).toBeInTheDocument()
    expect(within(getStatCard('Completed orders')).getByText('12')).toBeInTheDocument()
    expect(within(getStatCard('Rating')).getByText('★ 4.8')).toBeInTheDocument()
    expect(within(getStatCard('Rating')).getByText('10 reviews')).toBeInTheDocument()
  })

  it('uses the shared page title style', async () => {
    vi.spyOn(sellerService, 'getStats').mockResolvedValue(stats)
    renderPage()

    expect(await screen.findByRole('list', { name: 'Business summary' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toHaveClass('page-title')
  })

  it('renders the latest orders', async () => {
    vi.spyOn(sellerService, 'getStats').mockResolvedValue(stats)
    renderPage()

    const logoOrder = (await screen.findByText('I will design your logo')).closest('li')
    expect(within(logoOrder).getByText(/Liam Brooks/)).toBeInTheDocument()
    expect(within(logoOrder).getByText('In progress')).toBeInTheDocument()
    expect(within(logoOrder).getByText('$45.00')).toBeInTheDocument()
    expect(screen.getByText('I will build your website')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View all orders' })).toHaveAttribute(
      'href',
      '/seller/orders',
    )
  })

  it('renders an empty state for a new seller', async () => {
    vi.spyOn(sellerService, 'getStats').mockResolvedValue(emptyStats)
    renderPage()

    expect(await screen.findByText(/No orders yet/)).toBeInTheDocument()
    expect(within(getStatCard('Net income')).getByText('$0.00')).toBeInTheDocument()
    expect(within(getStatCard('Rating')).getByText('No reviews yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to my gigs' })).toHaveAttribute(
      'href',
      '/seller/gigs',
    )
  })

  it('shows a loading message and then an error when the stats cannot be loaded', async () => {
    vi.spyOn(sellerService, 'getStats').mockRejectedValue(new Error('Network Error'))
    renderPage()

    expect(screen.getByText('Loading...')).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your dashboard, please try again',
    )
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument()
  })
})
