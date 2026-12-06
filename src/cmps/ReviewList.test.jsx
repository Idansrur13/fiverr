import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReviewList } from './ReviewList'
import { reviewService } from '../services/review.service'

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
    vi.restoreAllMocks()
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
    expect(screen.getByRole('button', { name: 'Show More Reviews' })).toBeInTheDocument()
  })

  it('shows more reviews on Show more', () => {
    render(<ReviewList reviews={reviews} />)

    fireEvent.click(screen.getByRole('button', { name: 'Show More Reviews' }))

    expect(screen.getByText('Review text 6')).toBeInTheDocument()
    expect(screen.getByText('Review text 7')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show More Reviews' })).not.toBeInTheDocument()
  })

  it('loads the next page on Show More Reviews', async () => {
    const gigId = 'c174c7b5-393d-4c54-921f-dc150ae34f26'
    const firstPage = reviews.slice(0, 5)
    const nextReview = reviews[5]
    vi.spyOn(reviewService, 'getByGig')
      .mockResolvedValueOnce({ reviews: firstPage, total: 6, hasMore: true })
      .mockResolvedValueOnce({ reviews: [nextReview], total: 6, hasMore: false })

    render(<ReviewList gigId={gigId} />)

    expect(await screen.findByText('Review text 5')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show More Reviews' }))

    expect(await screen.findByText('Review text 6')).toBeInTheDocument()
    await waitFor(() => {
      expect(reviewService.getByGig).toHaveBeenLastCalledWith(gigId, {
        sort: 'relevant',
        rating: null,
        page: 2,
      })
    })
    expect(screen.queryByRole('button', { name: 'Show More Reviews' })).not.toBeInTheDocument()
  })

  it('starts from page 1 when the sort changes', async () => {
    const gigId = 'c174c7b5-393d-4c54-921f-dc150ae34f26'
    const getByGig = vi
      .spyOn(reviewService, 'getByGig')
      .mockResolvedValueOnce({ reviews: [reviews[0]], total: 6, hasMore: true })
      .mockResolvedValueOnce({ reviews: [reviews[1]], total: 6, hasMore: false })
      .mockResolvedValueOnce({ reviews: [reviews[0]], total: 6, hasMore: true })
    const { rerender } = render(<ReviewList gigId={gigId} sort="relevant" />)

    await waitFor(() => expect(getByGig).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByRole('button', { name: 'Show More Reviews' }))
    expect(await screen.findByText('Review text 2')).toBeInTheDocument()
    rerender(<ReviewList gigId={gigId} sort="recent" />)

    await waitFor(() => {
      expect(getByGig).toHaveBeenLastCalledWith(gigId, {
        sort: 'recent',
        rating: null,
        page: 1,
      })
    })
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
})
