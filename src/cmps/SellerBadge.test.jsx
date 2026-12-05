import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { SellerBadge } from './SellerBadge'

function countStars(container, state) {
  return container.querySelectorAll(`.rating-stars .star-icon.${state}`).length
}

describe('SellerBadge', () => {
  it('fills the stars by the rounded rating', () => {
    const { container } = render(<SellerBadge rating={3.2} reviewsCount={12} />)

    expect(countStars(container, 'filled')).toBe(3)
    expect(countStars(container, 'empty')).toBe(2)
    expect(screen.getByText('3.2')).toBeInTheDocument()
  })

  it('fills all five stars for a rating that rounds to 5', () => {
    const { container } = render(<SellerBadge rating={4.9} reviewsCount={12} />)

    expect(countStars(container, 'filled')).toBe(5)
    expect(countStars(container, 'empty')).toBe(0)
  })

  it('links the reviews count with a singular label for one review', () => {
    render(<SellerBadge rating={5} reviewsCount={1} reviewsHref="#gig-reviews" />)

    const link = screen.getByRole('link', { name: '1 review' })
    expect(link).toHaveAttribute('href', '#gig-reviews')
    expect(link).toHaveTextContent('(1 review)')
  })

  it('shows the diamonds of each level', () => {
    const { rerender } = render(<SellerBadge level="TOP_RATED" rating={5} />)
    expect(screen.getByText('◆◆◆')).toBeInTheDocument()

    rerender(<SellerBadge level="LEVEL_2" rating={5} />)
    expect(screen.getByText('◆◆◇')).toBeInTheDocument()

    rerender(<SellerBadge level="LEVEL_1" rating={5} />)
    expect(screen.getByText('◆◇◇')).toBeInTheDocument()

    // A new seller has no diamonds
    rerender(<SellerBadge level="NEW" rating={5} />)
    expect(screen.getByText('New Seller')).toBeInTheDocument()
    expect(screen.queryByText(/[◆◇]/)).not.toBeInTheDocument()
  })
})
