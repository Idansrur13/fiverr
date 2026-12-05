import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OrderSummary } from './OrderSummary'

const gig = {
  title: 'Logo design',
  images: ['logo.jpg'],
  daysToMake: 3,
}

describe('OrderSummary', () => {
  it('renders the price summary without subtotal or VAT rows', () => {
    render(<OrderSummary gig={gig} price={100} serviceFee={5.5} total={105.5} />)

    expect(screen.getByRole('heading', { name: 'Price summary' })).toBeInTheDocument()
    expect(screen.getByText('$100.00')).toBeInTheDocument()
    expect(screen.getByText('Service fee')).toBeInTheDocument()
    expect(screen.getByText('$5.50')).toBeInTheDocument()
    expect(screen.getByText('$105.50')).toBeInTheDocument()
    expect(screen.getByText('Order total')).toBeInTheDocument()
    expect(screen.queryByText(/subtotal|vat/i)).not.toBeInTheDocument()
  })

  it('uses the gig as the order line when there is no package', () => {
    render(<OrderSummary gig={gig} price={100} serviceFee={5.5} total={105.5} />)

    expect(screen.getByText('Gig')).toBeInTheDocument()
  })

  it('shows quantity and extra line items in the price summary', () => {
    const pkg = { id: 'p3', tier: 'PREMIUM', title: 'Premium', price: 150, daysToMake: 1 }
    const extras = [{ id: 'e1', title: 'Source files', price: 10 }]
    render(
      <OrderSummary
        gig={gig}
        pkg={pkg}
        quantity={2}
        extras={extras}
        serviceFee={17.05}
        total={327.05}
      />,
    )

    expect(screen.getByText('Premium')).toBeInTheDocument()
    expect(screen.getByText(/× 2/)).toBeInTheDocument()
    expect(screen.getByText('Source files')).toBeInTheDocument()
    expect(screen.getByText('$300.00')).toBeInTheDocument()
  })
})
