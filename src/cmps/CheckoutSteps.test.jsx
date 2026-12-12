import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { CheckoutSteps } from './CheckoutSteps'

describe('CheckoutSteps', () => {
  it('marks the current and the completed steps', () => {
    render(
      <MemoryRouter>
        <CheckoutSteps activeStep={2} completedSteps={[1]} previousUrl="/gig/g101" />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: /Order Details/ })).toHaveAttribute('href', '/gig/g101')
    expect(screen.getByText('Confirm & Pay').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('Order Details').previousElementSibling).toHaveTextContent('✓')
    expect(screen.getByText('Submit Requirements').closest('li')).toHaveClass('is-unavailable')
  })
})
