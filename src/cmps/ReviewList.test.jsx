import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReviewList } from './ReviewList'

const reviews = Array.from({ length: 7 }, (_, idx) => ({
  id: `review-${idx + 1}`,
  rating: 5,
  by: { fullname: `Reviewer ${idx + 1}` },
  txt: `Review text ${idx + 1}`,
  createdAt: new Date(2026, 0, idx + 1).getTime(),
}))

let originalLanguageDescriptor

describe('ReviewList', () => {
  afterEach(() => {
    vi.useRealTimers()
    if (originalLanguageDescriptor) {
      Object.defineProperty(window.navigator, 'language', originalLanguageDescriptor)
    } else {
      delete window.navigator.language
    }
    originalLanguageDescriptor = undefined
  })

  it('renders the first 5 reviews', () => {
    render(<ReviewList reviews={reviews} />)

    expect(screen.getByText('Review text 1')).toBeInTheDocument()
    expect(screen.getByText('Review text 5')).toBeInTheDocument()
    expect(screen.queryByText('Review text 6')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show more' })).toBeInTheDocument()
  })

  it('shows more reviews on Show more', () => {
    render(<ReviewList reviews={reviews} />)

    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))

    expect(screen.getByText('Review text 6')).toBeInTheDocument()
    expect(screen.getByText('Review text 7')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('renders an empty state when there are no reviews', () => {
    render(<ReviewList reviews={[]} />)

    expect(screen.getByText('No reviews yet.')).toBeInTheDocument()
  })

  it('renders reviewer country, rating and an English relative date', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-15T12:00:00.000Z'))
    const review = {
      ...reviews[0],
      by: { fullname: 'Liam Brooks', country: 'United States' },
      rating: 4,
      createdAt: '2026-01-15T12:00:00.000Z',
    }

    render(<ReviewList reviews={[review]} />)

    expect(screen.getByText('🇺🇸')).toBeInTheDocument()
    expect(screen.getByText('United States')).toBeInTheDocument()
    expect(screen.getByText('4.0')).toBeInTheDocument()
    expect(screen.getByText('2 months ago')).toBeInTheDocument()
    expect(screen.getByText(review.txt)).toBeInTheDocument()
  })

  it('uses initials when the reviewer has no image and omits unavailable country details', () => {
    const review = {
      ...reviews[0],
      by: { fullname: 'Elena Morgan' },
      rating: 4.5,
      createdAt: undefined,
    }

    render(<ReviewList reviews={[review]} />)

    expect(screen.getByText('EM')).toHaveClass('review-preview-avatar-fallback')
    expect(screen.queryByText('🇺🇸')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: '4.5 out of 5 stars' })).toBeInTheDocument()
  })

  it('shows the review date in English regardless of the browser language', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-01T12:00:00.000Z'))
    originalLanguageDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'language')
    Object.defineProperty(window.navigator, 'language', {
      configurable: true,
      value: 'he-IL',
    })

    render(
      <ReviewList
        reviews={[
          {
            id: 'english-date-review',
            rating: 5,
            by: { fullname: 'Reviewer' },
            txt: 'Review text',
            createdAt: '2026-01-01T12:00:00.000Z',
          },
        ]}
      />,
    )

    expect(screen.getByText('2 months ago')).toBeInTheDocument()
  })

  it('filters the reviews by the search text', () => {
    render(<ReviewList reviews={reviews} />)

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search reviews' }), {
      target: { value: 'reviewer 7' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))

    expect(screen.getByText('Review text 7')).toBeInTheDocument()
    expect(screen.queryByText('Review text 1')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('shows a message when no review matches the search', () => {
    render(<ReviewList reviews={reviews} />)

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search reviews' }), {
      target: { value: 'nothing like this' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))

    expect(screen.getByText('No reviews match your search.')).toBeInTheDocument()
  })

  it('sorts the reviews by the most recent first', () => {
    render(<ReviewList reviews={reviews} />)

    fireEvent.change(screen.getByRole('combobox', { name: 'Sort By' }), {
      target: { value: 'recent' },
    })

    const texts = screen.getAllByText(/^Review text/).map((element) => element.textContent)
    expect(texts).toEqual([
      'Review text 7',
      'Review text 6',
      'Review text 5',
      'Review text 4',
      'Review text 3',
    ])
  })

  it('marks a review as helpful and lets the vote be undone', () => {
    render(<ReviewList reviews={[reviews[0]]} />)
    const helpful = screen.getByRole('group', { name: 'Was this review helpful?' })
    const yesBtn = within(helpful).getByRole('button', { name: 'Yes' })

    fireEvent.click(yesBtn)
    expect(yesBtn).toHaveAttribute('aria-pressed', 'true')
    expect(within(helpful).getByRole('button', { name: 'No' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    fireEvent.click(yesBtn)
    expect(yesBtn).toHaveAttribute('aria-pressed', 'false')
  })
})
