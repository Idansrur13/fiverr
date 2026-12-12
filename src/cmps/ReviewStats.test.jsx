import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ReviewStats } from './ReviewStats'

const reviews = [{ rating: 5 }, { rating: 5 }, { rating: 4 }, { rating: 3 }]

describe('ReviewStats', () => {
  it('renders the average and the total count', () => {
    render(<ReviewStats reviews={reviews} />)

    expect(screen.getByText('4.3')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '4 reviews for this Gig' })).toBeInTheDocument()
  })

  it('renders a bar for each rating', () => {
    render(<ReviewStats reviews={reviews} />)

    const bars = screen.getAllByRole('progressbar')
    expect(bars).toHaveLength(5)
    expect(bars[0].firstElementChild).toHaveStyle({ width: '50%' })
    expect(bars[4]).toHaveAttribute('aria-valuenow', '0')
  })

  it('greys out a star row without reviews', () => {
    render(<ReviewStats reviews={reviews} />)

    expect(screen.getByText('2 Stars')).toHaveClass('is-empty')
    expect(screen.getByText('1 Star')).toHaveClass('is-empty')
    expect(screen.getByText('5 Stars')).not.toHaveClass('is-empty')
  })

  it('shows rating breakdown only when ratings are available', () => {
    const { rerender } = render(<ReviewStats reviews={reviews} />)

    expect(screen.queryByRole('heading', { name: 'Rating Breakdown' })).not.toBeInTheDocument()

    rerender(
      <ReviewStats
        reviews={[{ rating: 5, ratingBreakdown: { communication: 4, quality: 5, value: 3 } }]}
      />,
    )

    expect(screen.getByText('Communication')).toBeInTheDocument()
    expect(screen.getByText('Quality of delivery')).toBeInTheDocument()
    expect(screen.getByText('Value of delivery')).toBeInTheDocument()
  })

  it('fills the summary stars by the rounded average', () => {
    const { container } = render(<ReviewStats reviews={[{ rating: 2 }, { rating: 3 }]} />)

    const stars = container.querySelectorAll('.review-stats-stars svg')
    const filled = [...stars].filter((star) => star.getAttribute('fill') === 'currentColor')
    expect(stars).toHaveLength(5)
    expect(filled).toHaveLength(3)
    expect(screen.getByRole('img', { name: 'Rated 2.5 out of 5' })).toBeInTheDocument()
  })

  it('uses the singular review label', () => {
    render(<ReviewStats reviews={[{ rating: 5 }]} />)

    expect(screen.getByRole('heading', { name: '1 review for this Gig' })).toBeInTheDocument()
  })

  it('filters by rating on a stars row click', () => {
    const onRatingChange = vi.fn()
    const { rerender } = render(<ReviewStats reviews={reviews} onRatingChange={onRatingChange} />)

    fireEvent.click(screen.getByRole('button', { name: /4 Stars/ }))
    expect(onRatingChange).toHaveBeenCalledWith(4)

    rerender(<ReviewStats reviews={reviews} selectedRating={4} onRatingChange={onRatingChange} />)
    fireEvent.click(screen.getByRole('button', { name: /4 Stars/ }))
    expect(onRatingChange).toHaveBeenLastCalledWith(null)
  })

  it('uses the whole gig rating, total and counts instead of the loaded reviews', () => {
    render(
      <ReviewStats
        reviews={[{ rating: 1 }]}
        rating={4.7}
        total={23}
        counts={{ 5: 15, 4: 8, 3: 0, 2: 0, 1: 0 }}
        selectedRating={4}
      />,
    )

    expect(screen.getByRole('heading', { name: '23 reviews for this Gig' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Rated 4.7 out of 5' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: '5 star reviews' })).toHaveAttribute(
      'aria-valuenow',
      '15',
    )
    expect(screen.getByRole('button', { name: /4 Stars/ })).toHaveAttribute('aria-pressed', 'true')
  })
})
