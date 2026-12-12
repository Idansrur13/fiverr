import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { orderService } from '../services/order.service'
import { reviewService } from '../services/review.service'
import { userService } from '../services/user.service'
import { OrderDetailsPage } from './OrderDetailsPage'

const user = { id: 'buyer-1', fullname: 'Buyer' }
const order = {
  id: 'order-123',
  buyer: user,
  buyerId: user.id,
  seller: { id: 'seller-1', fullname: 'Seller Name' },
  sellerId: 'seller-1',
  gig: { id: 'gig-1', title: 'Logo design', imgUrl: '/logo.jpg' },
  gigId: 'gig-1',
  package: { id: 'package-1', title: 'Standard', daysToMake: 5, revisions: 2 },
  price: 120,
  serviceFee: 6.6,
  total: 126.6,
  quantity: 1,
  status: 'IN_PROGRESS',
  revisionsUsed: 0,
  deliveries: [],
  createdAt: '2026-11-20T12:00:00.000Z',
  dueAt: '2026-11-25T12:00:00.000Z',
}

function renderOrderDetails(path = '/orders/order-123', state = null) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: path, state }]}>
      <Routes>
        <Route path="/orders/:orderId" element={<OrderDetailsPage />} />
        <Route path="/gig/:gigId" element={<h1>Gig page</h1>} />
        <Route path="/orders" element={<h1>Orders page</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('OrderDetailsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(userService, 'getLoggedinUser').mockReturnValue(user)
    vi.spyOn(orderService, 'getById').mockResolvedValue(order)
  })

  it('loads the order by the id in the url', async () => {
    renderOrderDetails('/orders/order-123')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Logo design' }),
    ).toBeInTheDocument()
    expect(orderService.getById).toHaveBeenCalledWith('order-123')
    expect(screen.getByText('Order #order-123')).toBeInTheDocument()
    expect(screen.getByText('Seller: Seller Name')).toBeInTheDocument()
    expect(screen.getByText('Nov 25, 2026')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Write a review' })).not.toBeInTheDocument()
  })

  it('uses the shared page title style', async () => {
    renderOrderDetails('/orders/order-123')

    expect(await screen.findByRole('heading', { level: 1, name: 'Logo design' })).toHaveClass(
      'page-title',
    )
  })

  it('renders the price breakdown with service fee and total', async () => {
    orderService.getById.mockResolvedValue({ ...order, status: 'COMPLETED' })
    renderOrderDetails()

    const table = await screen.findByRole('table')
    expect(within(table).getByRole('columnheader', { name: 'Item' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Quantity' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Days' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Price' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Service fee' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Total' })).toBeInTheDocument()
    expect(within(table).getByText('$120.00')).toBeInTheDocument()
    expect(within(table).getByText('$6.60')).toBeInTheDocument()
    expect(within(table).getByText('$126.60')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Order again' })).toHaveAttribute('href', '/gig/gig-1')
  })

  it('shows the review form only to the buyer after the order is completed', async () => {
    orderService.getById.mockResolvedValue({ ...order, status: 'COMPLETED' })
    renderOrderDetails()

    expect(await screen.findByRole('heading', { name: 'Write a review' })).toBeInTheDocument()
    expect(screen.getByLabelText('Your review')).toBeInTheDocument()
  })

  it('does not show the review form to the seller', async () => {
    vi.spyOn(userService, 'getLoggedinUser').mockReturnValue({
      id: 'seller-1',
      fullname: 'Seller Name',
    })
    orderService.getById.mockResolvedValue({ ...order, status: 'COMPLETED' })
    renderOrderDetails()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Logo design' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Write a review' })).not.toBeInTheDocument()
  })

  it('shows an existing review instead of the form', async () => {
    orderService.getById.mockResolvedValue({
      ...order,
      status: 'COMPLETED',
      review: {
        id: 'review-1',
        rating: 5,
        txt: 'Excellent work from start to finish.',
        createdAt: '2026-11-25T12:00:00.000Z',
        by: { fullname: 'Buyer' },
      },
    })
    renderOrderDetails()

    expect(await screen.findByText('Excellent work from start to finish.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Write a review' })).not.toBeInTheDocument()
  })

  it('updates the order view after a review is submitted', async () => {
    const userEventInstance = userEvent.setup()
    const review = {
      id: 'review-2',
      rating: 5,
      txt: 'Excellent work from start to finish.',
      createdAt: '2026-11-25T12:00:00.000Z',
      by: { fullname: 'Buyer' },
    }
    orderService.getById.mockResolvedValue({ ...order, status: 'COMPLETED' })
    vi.spyOn(reviewService, 'add').mockResolvedValue(review)
    renderOrderDetails()

    await screen.findByRole('heading', { name: 'Write a review' })
    await userEventInstance.click(screen.getByRole('button', { name: 'Rate 5 out of 5 stars' }))
    await userEventInstance.type(screen.getByLabelText('Your review'), review.txt)
    await userEventInstance.click(screen.getByRole('button', { name: 'Submit review' }))

    expect(await screen.findByRole('heading', { name: 'Your review' })).toBeInTheDocument()
    expect(screen.getByText(review.txt)).toBeInTheDocument()
  })

  it('loads the order and shows payment confirmation when payment was confirmed', async () => {
    renderOrderDetails('/orders/order-123', { paymentConfirmed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Logo design' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Your order has been placed successfully.')).toHaveAttribute(
      'role',
      'status',
    )
    expect(orderService.getById).toHaveBeenCalledWith('order-123')
  })

  it('shows an order saved by the local order service', async () => {
    orderService.getById.mockRestore()
    localStorage.removeItem('orderDB')
    const gig = {
      id: 'gig-local',
      title: 'Local logo gig',
      price: 50,
      daysToMake: 3,
      images: ['/local.jpg'],
      owner: { id: 'seller-1', fullname: 'Seller Name' },
    }
    const savedOrder = await orderService.add({ gig, buyer: user })

    renderOrderDetails(`/orders/${savedOrder.id}`, { paymentConfirmed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Local logo gig' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Your order has been placed successfully.')).toHaveAttribute(
      'role',
      'status',
    )
    expect(screen.getByText('Seller: Seller Name')).toBeInTheDocument()
    expect(screen.getAllByText('$52.75')).toHaveLength(2)
    localStorage.removeItem('orderDB')
  })

  it('shows a message when the order is not found', async () => {
    orderService.getById.mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }))
    renderOrderDetails()

    expect(await screen.findByRole('alert')).toHaveTextContent('Order not found')
  })

  it('shows a not found message for missing local orders', async () => {
    orderService.getById.mockRejectedValue(new Error('Cannot find order-123 in orderDB'))
    renderOrderDetails()

    expect(await screen.findByRole('alert')).toHaveTextContent('Order not found')
  })

  it('shows a message when the order belongs to another user', async () => {
    orderService.getById.mockRejectedValue(
      Object.assign(new Error('Forbidden'), { status: 403, code: 'FORBIDDEN' }),
    )
    renderOrderDetails()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to view this order',
    )
  })

  it('denies access when a returned order belongs to another user', async () => {
    orderService.getById.mockResolvedValue({
      ...order,
      buyer: { id: 'another-buyer' },
      buyerId: 'another-buyer',
      seller: { id: 'another-seller' },
      sellerId: 'another-seller',
    })
    renderOrderDetails()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to view this order',
    )
  })

  it('does not show Order again to the seller', async () => {
    vi.spyOn(userService, 'getLoggedinUser').mockReturnValue({
      id: 'seller-1',
      fullname: 'Seller Name',
    })
    orderService.getById.mockResolvedValue({ ...order, status: 'COMPLETED' })
    renderOrderDetails()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Logo design' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Order again' })).not.toBeInTheDocument()
  })

  it('shows Accept and Request revision to the buyer of a delivered order', async () => {
    orderService.getById.mockResolvedValue({
      ...order,
      status: 'DELIVERED',
      revisionsUsed: 1,
      deliveries: [
        {
          id: 'delivery-1',
          message: 'The revised logo files are ready for review.',
          files: ['https://files.test/logo.png'],
          createdAt: '2026-11-24T12:00:00.000Z',
        },
      ],
    })

    renderOrderDetails()

    expect(await screen.findByRole('button', { name: 'Accept & Complete' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Request revision' })).toBeEnabled()
    expect(screen.getByText('1 revision(s) remaining')).toBeInTheDocument()
    expect(screen.getByText('The revised logo files are ready for review.')).toBeInTheDocument()
  })

  it('shows Accept for a delivered order without a delivery record', async () => {
    orderService.getById.mockResolvedValue({ ...order, status: 'DELIVERED', deliveries: [] })
    renderOrderDetails()

    expect(await screen.findByRole('button', { name: 'Accept & Complete' })).toBeInTheDocument()
  })

  it('requires and submits a message when the buyer requests a revision', async () => {
    const userEventInstance = userEvent.setup()
    orderService.getById.mockResolvedValue({ ...order, status: 'DELIVERED', deliveries: [] })
    vi.spyOn(orderService, 'updateStatus').mockResolvedValue({
      ...order,
      status: 'IN_PROGRESS',
    })
    renderOrderDetails()

    await userEventInstance.click(await screen.findByRole('button', { name: 'Request revision' }))
    const message = 'Please adjust the layout and colors.'
    const textarea = screen.getByLabelText('Explain what needs to be revised')
    expect(screen.getByRole('button', { name: 'Send revision request' })).toBeDisabled()

    await userEventInstance.type(textarea, message)
    await userEventInstance.click(screen.getByRole('button', { name: 'Send revision request' }))

    expect(orderService.updateStatus).toHaveBeenCalledWith('order-123', 'IN_PROGRESS', 'buyer', {
      message,
    })
  })

  it('shows the revision request to the seller next to Deliver now', async () => {
    vi.spyOn(userService, 'getLoggedinUser').mockReturnValue({
      id: 'seller-1',
      fullname: 'Seller Name',
    })
    const message = 'Please adjust the layout and colors.'
    orderService.getById.mockResolvedValue({
      ...order,
      status: 'IN_PROGRESS',
      revisionMessage: message,
      revisionRequestedAt: '2026-11-24T12:00:00.000Z',
    })
    renderOrderDetails()

    const note = await screen.findByRole('note')
    expect(within(note).getByText('Revision requested')).toBeInTheDocument()
    expect(within(note).getByText(message)).toBeInTheDocument()
    expect(screen.getAllByText(message)).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Deliver now' })).toBeInTheDocument()
  })

  it('hides the countdown for a delivered order', async () => {
    orderService.getById.mockResolvedValue({
      ...order,
      status: 'DELIVERED',
      deliveredAt: '2026-11-24T12:00:00.000Z',
    })
    renderOrderDetails()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Logo design' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(screen.queryByText('Late')).not.toBeInTheDocument()
  })
})
