import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SellerBadge } from './SellerBadge'

describe('SellerBadge', () => {
  it('shows the actual rating and rounds the full stars', () => {
    const { container } = render(<SellerBadge rating={3.2} reviewsCount={1} level="TOP_RATED" />)

    expect(screen.getByRole('img', { name: '3.2 out of 5 stars' })).toBeInTheDocument()
    expect(screen.getByText('3.2')).toBeInTheDocument()
    expect(container.querySelectorAll('.star-icon.is-full')).toHaveLength(3)
    expect(screen.getByText('(1 review)')).toBeInTheDocument()
    expect(container.querySelector('.badge-decoration')).toHaveAttribute('aria-hidden', 'true')
  })

  it('uses a link for linked review counts and pluralizes multiple reviews', () => {
    render(<SellerBadge rating={4.6} reviewsCount={12} reviewsHref="#gig-reviews" />)

    expect(screen.getByRole('link', { name: '(12 reviews)' })).toHaveAttribute(
      'href',
      '#gig-reviews',
    )
  })

  it('does not make an unlinked review count a link', () => {
    render(<SellerBadge rating={4.6} reviewsCount={0} />)

    expect(screen.getByText('(0 reviews)')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '(0 reviews)' })).not.toBeInTheDocument()
  })
})
