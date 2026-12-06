import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { gigService } from '../services/gig.service'
import { userService } from '../services/user.service'
import { addOrder } from '../store/order.actions'
import { CheckoutPage } from './CheckoutPage'

vi.mock('../services/gig.service', () => ({
  gigService: {
    getById: vi.fn(),
  },
}))

vi.mock('../services/user.service', () => ({
  userService: {
    getLoggedinUser: vi.fn(),
  },
}))

vi.mock('../store/order.actions', () => ({
  addOrder: vi.fn(),
}))

const gig = {
  id: 'g101',
  title: 'Logo design gig',
  price: 100,
  daysToMake: 3,
  images: ['logo.jpg'],
  owner: { id: 'seller-1', fullname: 'Seller' },
  packages: [
    {
      id: 'basic',
      tier: 'BASIC',
      title: 'Basic',
      price: 100,
      daysToMake: 3,
      features: ['Vector file', 'Print-ready design'],
    },
    {
      id: 'standard',
      tier: 'STANDARD',
      title: 'Standard',
      price: 150,
      daysToMake: 4,
      features: ['Three concepts', 'Source file'],
    },
    { id: 'premium', tier: 'PREMIUM', title: 'Premium', price: 250, daysToMake: 5 },
  ],
  extras: [
    {
      id: 'source-extra',
      title: 'Source file',
      description: 'Editable project file',
      price: 25,
      extraDays: 2,
    },
  ],
}
const buyer = { id: 'buyer-1', fullname: 'Buyer' }

function OrderPageStub() {
  const { orderId } = useParams()
  const { state } = useLocation()
  return <h1>{state?.paymentConfirmed ? `Order ${orderId} confirmed` : `Order ${orderId}`}</h1>
}

function renderCheckout(packageId, search = '') {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/checkout/g101', search, state: { packageId } }]}>
      <Routes>
        <Route path="/checkout/:gigId" element={<CheckoutPage />} />
        <Route path="/orders/:orderId" element={<OrderPageStub />} />
        <Route path="/gig/:gigId" element={<h1>Gig details</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function pay() {
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm & Pay' }))
}

async function getSummary() {
  return within(await screen.findByRole('region', { name: 'Order summary' }))
}

describe('CheckoutPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    gigService.getById.mockResolvedValue(gig)
    userService.getLoggedinUser.mockReturnValue(buyer)
    addOrder.mockResolvedValue({ id: 'order-123' })
  })

  it('loads the gig by the id in the url', async () => {
    renderCheckout()

    expect(await screen.findByRole('heading', { name: 'Logo design gig' })).toBeInTheDocument()
    expect(gigService.getById).toHaveBeenCalledWith('g101')
  })

  it('shows "Gig not found" when the gig does not exist', async () => {
    gigService.getById.mockRejectedValue(new Error('Cannot find g101 in gigDB'))
    renderCheckout()

    expect(await screen.findByRole('alert')).toHaveTextContent('Gig not found')
    expect(screen.queryByRole('button', { name: 'Confirm & Pay' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to gig' })).toHaveAttribute('href', '/gig/g101')
  })

  it('shows a load error when the gig cannot be loaded', async () => {
    gigService.getById.mockRejectedValue(new Error('Network error'))
    renderCheckout()

    expect(await screen.findByRole('alert')).toHaveTextContent(/failed to load gig/i)
    expect(screen.queryByRole('button', { name: 'Confirm & Pay' })).not.toBeInTheDocument()
  })

  it('shows the package features, service fee and total', async () => {
    renderCheckout('basic')

    const summary = await getSummary()
    expect(summary.getByText('Basic')).toBeInTheDocument()
    expect(summary.getByText('Vector file')).toBeInTheDocument()
    expect(summary.getByText('Print-ready design')).toBeInTheDocument()
    expect(summary.getByText('3 days')).toBeInTheDocument()
    expect(summary.getByText('Total delivery time')).toBeInTheDocument()
    expect(summary.getByText('$100.00')).toBeInTheDocument()
    expect(summary.getByText('$5.50')).toBeInTheDocument()
    expect(summary.getByText('$105.50')).toBeInTheDocument()
    expect(summary.getByText('Service fee (5.5%)')).toBeInTheDocument()

    await pay()

    await waitFor(() => {
      expect(addOrder).toHaveBeenCalledWith({
        gig,
        buyer,
        pkg: gig.packages[0],
        quantity: 1,
        extraIds: [],
      })
    })
  })

  it('reads the package from the url', async () => {
    renderCheckout(undefined, '?package=STANDARD')

    const summary = await getSummary()
    expect(summary.getByText('Standard')).toBeInTheDocument()

    await pay()

    await waitFor(() => {
      expect(addOrder).toHaveBeenCalledWith({
        gig,
        buyer,
        pkg: gig.packages[1],
        quantity: 1,
        extraIds: [],
      })
    })
  })

  it('reads the quantity and extras from the url', async () => {
    renderCheckout(undefined, '?package=STANDARD&quantity=2&extras=source-extra')

    const summary = await getSummary()
    expect(summary.getByText('Quantity: 2')).toBeInTheDocument()
    expect(
      within(summary.getByRole('list', { name: 'Selected extras' })).getByText(/Source file/),
    ).toBeInTheDocument()
    expect(summary.getByText('6 days')).toBeInTheDocument()
    expect(summary.getByText('$325.00')).toBeInTheDocument()

    await pay()

    await waitFor(() => {
      expect(addOrder).toHaveBeenCalledWith({
        gig,
        buyer,
        pkg: gig.packages[1],
        quantity: 2,
        extraIds: ['source-extra'],
      })
    })
  })

  it('uses the first package when no known package was chosen', async () => {
    renderCheckout('removed-package')

    const summary = await getSummary()
    expect(summary.getByText('Basic')).toBeInTheDocument()
    expect(summary.getByText('$105.50')).toBeInTheDocument()

    await pay()

    await waitFor(() => {
      expect(addOrder).toHaveBeenCalledWith({
        gig,
        buyer,
        pkg: gig.packages[0],
        quantity: 1,
        extraIds: [],
      })
    })
    expect(screen.queryByLabelText(/card number|expiration|cvv/i)).not.toBeInTheDocument()
  })

  it('orders the gig itself when it has no packages', async () => {
    const gigWithoutPackages = { ...gig, packages: undefined }
    gigService.getById.mockResolvedValue(gigWithoutPackages)
    renderCheckout()

    const summary = await getSummary()
    expect(summary.queryByText('Package')).not.toBeInTheDocument()
    expect(summary.getByText('3 days')).toBeInTheDocument()

    await pay()

    await waitFor(() => {
      expect(addOrder).toHaveBeenCalledWith({
        gig: gigWithoutPackages,
        buyer,
        pkg: null,
        quantity: 1,
        extraIds: [],
      })
    })
  })

  it('shows the server error', async () => {
    addOrder.mockRejectedValueOnce({
      response: { data: { error: 'Payment service unavailable' } },
    })
    renderCheckout()

    await pay()

    expect(await screen.findByRole('alert')).toHaveTextContent('Payment service unavailable')
    const payBtn = screen.getByRole('button', { name: 'Confirm & Pay' })
    expect(payBtn).toBeEnabled()
  })

  it('disables Confirm & Pay while sending', async () => {
    addOrder.mockReturnValue(new Promise(() => {}))
    renderCheckout()

    await pay()

    expect(screen.getByRole('button', { name: 'Processing...' })).toBeDisabled()
    expect(addOrder).toHaveBeenCalledTimes(1)
  })

  it('does not let the seller order their own gig', async () => {
    userService.getLoggedinUser.mockReturnValue({ id: 'seller-1', fullname: 'Seller' })
    renderCheckout()

    expect(await screen.findByRole('alert')).toHaveTextContent('You cannot order your own gig.')
    expect(screen.getByRole('button', { name: 'Confirm & Pay' })).toBeDisabled()
  })

  it('creates the order on Confirm & Pay and goes to the next step', async () => {
    renderCheckout()

    await pay()

    expect(
      await screen.findByRole('heading', { name: 'Order order-123 confirmed' }),
    ).toBeInTheDocument()
  })

  it('offers demo payment choices without collecting card details', async () => {
    renderCheckout()

    expect(await screen.findByLabelText('Credit & Debit Cards')).toBeInTheDocument()
    expect(screen.getByLabelText('PayPal')).toBeInTheDocument()
    expect(screen.getByText(/demo payment only/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/card number|expiration|cvv/i)).not.toBeInTheDocument()
  })

  it('navigates back to the gig', async () => {
    renderCheckout()

    fireEvent.click(await screen.findByRole('link', { name: /Order Details/ }))

    expect(await screen.findByRole('heading', { name: 'Gig details' })).toBeInTheDocument()
  })
})
