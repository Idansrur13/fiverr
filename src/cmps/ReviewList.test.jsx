import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

const gigId = 'c174c7b5-393d-4c54-921f-dc150ae34f26'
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
    expect(screen.queryByRole('button', { name: 'Show More Reviews' })).not.toBeInTheDocument()
  })

  it('shows a message when no review matches the search', () => {
    render(<ReviewList reviews={reviews} />)

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search reviews' }), {
      target: { value: 'nothing like this' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))

    expect(screen.getByText('No reviews match your search.')).toBeInTheDocument()
  })

  it('has one Sort By select that reports the chosen sort', () => {
    const onSortChange = vi.fn()
    render(<ReviewList reviews={reviews} sort="relevant" onSortChange={onSortChange} />)

    expect(screen.getAllByRole('combobox')).toHaveLength(1)
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort By' }), {
      target: { value: 'recent' },
    })

    expect(onSortChange).toHaveBeenCalledWith('recent')
  })

  it('starts the local reviews from page 1 when the star filter changes', () => {
    const { rerender } = render(<ReviewList reviews={reviews} rating={null} />)
    fireEvent.click(screen.getByRole('button', { name: 'Show More Reviews' }))
    expect(screen.getByText('Review text 7')).toBeInTheDocument()

    rerender(<ReviewList reviews={reviews} rating={5} />)

    expect(screen.getByText('Review text 5')).toBeInTheDocument()
    expect(screen.queryByText('Review text 6')).not.toBeInTheDocument()
  })

  it('shows a message when no review matches the star filter', () => {
    render(<ReviewList reviews={[]} rating={1} />)

    expect(screen.getByText('No reviews match this rating.')).toBeInTheDocument()
  })

  describe('with a database gig', () => {
    it('loads the next page on Show More Reviews', async () => {
      const getByGig = vi
        .spyOn(reviewService, 'getByGig')
        .mockResolvedValueOnce({ reviews: reviews.slice(0, 5), total: 6, hasMore: true })
        .mockResolvedValueOnce({ reviews: [reviews[5]], total: 6, hasMore: false })

      render(<ReviewList gigId={gigId} />)

      expect(await screen.findByText('Review text 5')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Show More Reviews' }))

      expect(await screen.findByText('Review text 6')).toBeInTheDocument()
      expect(screen.getByText('Review text 1')).toBeInTheDocument()
      expect(getByGig).toHaveBeenLastCalledWith(gigId, {
        sort: 'relevant',
        rating: null,
        q: '',
        page: 2,
      })
      expect(screen.queryByRole('button', { name: 'Show More Reviews' })).not.toBeInTheDocument()
    })

    it('starts from page 1 when the sort changes', async () => {
      const getByGig = vi
        .spyOn(reviewService, 'getByGig')
        .mockResolvedValueOnce({ reviews: [reviews[0]], total: 6, hasMore: true })
        .mockResolvedValueOnce({ reviews: [reviews[1]], total: 6, hasMore: true })
        .mockResolvedValueOnce({ reviews: [reviews[2]], total: 6, hasMore: true })
      const { rerender } = render(<ReviewList gigId={gigId} sort="relevant" />)

      fireEvent.click(await screen.findByRole('button', { name: 'Show More Reviews' }))
      expect(await screen.findByText('Review text 2')).toBeInTheDocument()
      rerender(<ReviewList gigId={gigId} sort="recent" />)

      expect(await screen.findByText('Review text 3')).toBeInTheDocument()
      expect(screen.queryByText('Review text 1')).not.toBeInTheDocument()
      expect(getByGig).toHaveBeenLastCalledWith(gigId, {
        sort: 'recent',
        rating: null,
        q: '',
        page: 1,
      })
    })

    it('starts from page 1 when the star filter changes', async () => {
      const getByGig = vi
        .spyOn(reviewService, 'getByGig')
        .mockResolvedValueOnce({ reviews: [reviews[0]], total: 6, hasMore: true })
        .mockResolvedValueOnce({ reviews: [reviews[1]], total: 6, hasMore: true })
        .mockResolvedValueOnce({ reviews: [reviews[2]], total: 1, hasMore: false })
      const { rerender } = render(<ReviewList gigId={gigId} rating={null} />)

      fireEvent.click(await screen.findByRole('button', { name: 'Show More Reviews' }))
      expect(await screen.findByText('Review text 2')).toBeInTheDocument()
      rerender(<ReviewList gigId={gigId} rating={4} />)

      expect(await screen.findByText('Review text 3')).toBeInTheDocument()
      expect(screen.queryByText('Review text 1')).not.toBeInTheDocument()
      expect(screen.queryByText('Review text 2')).not.toBeInTheDocument()
      expect(getByGig).toHaveBeenLastCalledWith(gigId, {
        sort: 'relevant',
        rating: 4,
        q: '',
        page: 1,
      })
    })

    it('sends the search to the api instead of filtering only the loaded page', async () => {
      const getByGig = vi
        .spyOn(reviewService, 'getByGig')
        .mockResolvedValueOnce({ reviews: reviews.slice(0, 5), total: 7, hasMore: true })
        .mockResolvedValueOnce({ reviews: [reviews[6]], total: 1, hasMore: false })
      render(<ReviewList gigId={gigId} />)
      await screen.findByText('Review text 1')

      fireEvent.change(screen.getByRole('searchbox', { name: 'Search reviews' }), {
        target: { value: ' reviewer 7 ' },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Search' }))

      expect(await screen.findByText('Review text 7')).toBeInTheDocument()
      expect(screen.queryByText('Review text 1')).not.toBeInTheDocument()
      expect(getByGig).toHaveBeenLastCalledWith(gigId, {
        sort: 'relevant',
        rating: null,
        q: 'reviewer 7',
        page: 1,
      })
    })

    it('shows the empty state when the gig has no reviews', async () => {
      vi.spyOn(reviewService, 'getByGig').mockResolvedValue({
        reviews: [],
        total: 0,
        hasMore: false,
      })
      render(<ReviewList gigId={gigId} />)

      expect(await screen.findByText('No reviews yet.')).toBeInTheDocument()
    })

    it('shows an error when the reviews cannot be loaded', async () => {
      vi.spyOn(reviewService, 'getByGig').mockRejectedValue(new Error('down'))
      render(<ReviewList gigId={gigId} />)

      await waitFor(() =>
        expect(screen.getByRole('alert')).toHaveTextContent('Could not load reviews.'),
      )
    })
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
