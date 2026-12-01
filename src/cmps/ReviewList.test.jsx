import { fireEvent, render, screen } from '@testing-library/react'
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
})
