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
    getLevelLabel: (level) => ({ TOP_RATED: 'Top Rated' })[level] || '',
    getLevelDiamonds: (level) => (level === 'TOP_RATED' ? '◆◆◆' : ''),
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
  owner: {
    id: 'seller-1',
    fullname: 'Seller',
    imgUrl: 'seller.jpg',
    level: 'TOP_RATED',
    rating: 4.9,
  },
  reviews: [{ id: 'review-1' }, { id: 'review-2' }],
  packages: [
    {
      id: 'basic',
      tier: 'BASIC',
      title: 'Basic',
      price: 100,
      daysToMake: 3,
      revisions: 2,
      description: 'Basic logo package',
      features: ['Vector file', 'Print-ready design'],
    },
    {
      id: 'standard',
      tier: 'STANDARD',
      title: 'Standard',
      price: 150,
      daysToMake: 4,
      revisions: 5,
      description: 'Standard logo package',
      features: ['Three concepts', 'Source file'],
    },
    { id: 'premium', tier: 'PREMIUM', title: 'Premium', price: 250, daysToMake: 5 },
  ],
  extras: [
    {
      id: 'source-extra',
      title: 'Source file extra',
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
  fireEvent.click(await screen.findByRole('button', { name: 'Pay $105.50' }))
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

  it('uses the shared page title style', async () => {
    renderCheckout()

    expect(await screen.findByRole('heading', { level: 1, name: 'Checkout' })).toHaveClass(
      'page-title',
    )
  })

  it('shows "Gig not found" when the gig does not exist', async () => {
    gigService.getById.mockRejectedValue(new Error('Cannot find g101 in gigDB'))
    renderCheckout()

    expect(await screen.findByRole('alert')).toHaveTextContent('Gig not found')
    expect(screen.queryByRole('button', { name: /^pay/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to gig' })).toHaveAttribute('href', '/gig/g101')
  })

  it('shows a load error when the gig cannot be loaded', async () => {
    gigService.getById.mockRejectedValue(new Error('Network error'))
    renderCheckout()

    expect(await screen.findByRole('alert')).toHaveTextContent(/failed to load gig/i)
    expect(screen.queryByRole('button', { name: /^pay/i })).not.toBeInTheDocument()
  })

  it('does not show a steps bar', async () => {
    renderCheckout('basic')

    await screen.findByRole('heading', { name: 'Order details' })
    expect(screen.queryByRole('navigation', { name: 'Checkout steps' })).not.toBeInTheDocument()
    expect(screen.queryByText('✓')).not.toBeInTheDocument()
  })

  it('shows the order details with the package, delivery time and revisions', async () => {
    renderCheckout('basic')

    const details = await screen.findByRole('region', { name: 'Order details' })
    expect(within(details).getByRole('img', { name: 'Logo design gig thumbnail' })).toHaveAttribute(
      'src',
      'logo.jpg',
    )
    expect(within(details).getByRole('heading', { name: 'Logo design gig' })).toBeInTheDocument()
    expect(within(details).getByText('Basic')).toBeInTheDocument()
    expect(within(details).getByText('3 days delivery')).toBeInTheDocument()
    expect(within(details).getByText('2 revisions')).toBeInTheDocument()
    expect(within(details).getByText('Seller')).toBeInTheDocument()
    expect(within(details).getByText('4.9')).toBeInTheDocument()
    expect(within(details).getByText('Top Rated')).toBeInTheDocument()
  })

  it('opens the package features from the order details', async () => {
    renderCheckout('basic')

    const details = await screen.findByRole('region', { name: 'Order details' })
    const featuresDisclosure = within(details).getByText('Package features').closest('details')
    expect(featuresDisclosure).not.toHaveAttribute('open')
    fireEvent.click(within(details).getByText('Package features'))
    expect(featuresDisclosure).toHaveAttribute('open')

    expect(within(details).getByText('Vector file')).toBeInTheDocument()
    expect(within(details).getByText('Print-ready design')).toBeInTheDocument()
  })

  it('shows the total and the Pay button above the price summary', async () => {
    renderCheckout('basic')

    const payButton = await screen.findByRole('button', { name: 'Pay $105.50' })
    expect(screen.getByText('Total', { selector: 'span' })).toBeInTheDocument()
    expect(
      screen.getByText(
        "By clicking the button, you agree to makerr's Terms of Service and Payment Terms",
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Safe and secure payment')).toBeInTheDocument()

    const priceSummary = screen.getByRole('heading', { name: 'Price summary' })
    expect(
      payButton.compareDocumentPosition(priceSummary) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.getByText('Service fee')).toBeInTheDocument()
    expect(screen.getByText('Order total')).toBeInTheDocument()
    expect(screen.queryByText(/subtotal|vat/i)).not.toBeInTheDocument()
  })

  it('creates the order on Pay and goes to the next step', async () => {
    renderCheckout('basic')

    await pay()

    expect(
      await screen.findByRole('heading', { name: 'Order order-123 confirmed' }),
    ).toBeInTheDocument()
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

  it('disables Pay while sending', async () => {
    addOrder.mockReturnValue(new Promise(() => {}))
    renderCheckout('basic')

    fireEvent.click(await screen.findByRole('button', { name: 'Pay $105.50' }))

    expect(screen.getByRole('button', { name: 'Processing...' })).toBeDisabled()
    expect(addOrder).toHaveBeenCalledTimes(1)
  })

  it('shows the server error', async () => {
    addOrder.mockRejectedValueOnce({
      response: { data: { error: 'Payment service unavailable' } },
    })
    renderCheckout('basic')

    await pay()

    expect(await screen.findByRole('alert')).toHaveTextContent('Payment service unavailable')
    expect(screen.getByRole('button', { name: 'Pay $105.50' })).toBeEnabled()
  })

  it('includes the package quantity and selected extras in the checkout summary', async () => {
    renderCheckout(undefined, '?package=STANDARD&quantity=2&extras=source-extra')

    expect(await screen.findByRole('button', { name: 'Pay $342.88' })).toBeInTheDocument()
    const summary = screen.getByRole('region', { name: 'Price summary' })
    expect(within(summary).getByText('Standard').closest('dt')).toHaveTextContent('× 2')
    expect(within(summary).getByText('Source file extra')).toBeInTheDocument()
    expect(within(summary).getByText('$17.88')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Pay $342.88' }))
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

  it('includes quantity and selected extras when the gig has no packages', async () => {
    gigService.getById.mockResolvedValue({ ...gig, packages: [] })
    renderCheckout(undefined, '?quantity=2&extras=source-extra')

    expect(await screen.findByRole('button', { name: 'Pay $237.38' })).toBeInTheDocument()
    const summary = screen.getByRole('region', { name: 'Price summary' })
    expect(within(summary).getByText('Gig').closest('dt')).toHaveTextContent('× 2')
    expect(within(summary).getByText('$200.00')).toBeInTheDocument()
    expect(within(summary).getByText('Source file extra')).toBeInTheDocument()
    expect(within(summary).getByText('$25.00')).toBeInTheDocument()
    expect(within(summary).getByText('$12.38')).toBeInTheDocument()
    expect(within(summary).getByText('$237.38')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Pay $237.38' }))
    await waitFor(() => {
      expect(addOrder).toHaveBeenCalledWith({
        gig: { ...gig, packages: [] },
        buyer,
        pkg: null,
        quantity: 2,
        extraIds: ['source-extra'],
      })
    })
  })

  it('caps the quantity from the url at the maximum', async () => {
    renderCheckout('basic', '?quantity=500')

    fireEvent.click(await screen.findByRole('button', { name: /^Pay \$/ }))

    await waitFor(() => {
      expect(addOrder).toHaveBeenCalledWith(expect.objectContaining({ quantity: 100 }))
    })
  })
})
