import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reviewService } from '../services/review.service'
import { ReviewForm } from './ReviewForm'

describe('ReviewForm', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('selects a rating with the stars', async () => {
    const user = userEvent.setup()
    render(<ReviewForm orderId="order-1" />)

    const rating = screen.getByRole('button', { name: 'Rate 4 out of 5 stars' })
    await user.click(rating)

    expect(rating).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Rate 5 out of 5 stars' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('requires a rating and at least 10 characters', async () => {
    const user = userEvent.setup()
    const addReview = vi.spyOn(reviewService, 'add').mockResolvedValue({})
    render(<ReviewForm orderId="order-1" />)

    await user.type(screen.getByLabelText('Your review'), 'Too short')
    await user.click(screen.getByRole('button', { name: 'Submit review' }))

    expect(screen.getByText('Choose a rating from 1 to 5 stars.')).toBeInTheDocument()
    expect(screen.getByText('Write at least 10 characters for your review.')).toBeInTheDocument()
    expect(addReview).not.toHaveBeenCalled()
  })

  it('submits the review and shows it', async () => {
    const user = userEvent.setup()
    const review = {
      id: 'review-1',
      orderId: 'order-1',
      gigId: 'gig-1',
      rating: 5,
      txt: 'Excellent work from start to finish.',
      text: 'Excellent work from start to finish.',
      createdAt: '2026-12-01T12:00:00.000Z',
      by: { fullname: 'Buyer One', country: 'Canada' },
    }
    const addReview = vi.spyOn(reviewService, 'add').mockResolvedValue(review)
    const onSuccess = vi.fn()
    render(<ReviewForm orderId="order-1" onSuccess={onSuccess} />)

    await user.click(screen.getByRole('button', { name: 'Rate 5 out of 5 stars' }))
    await user.type(screen.getByLabelText('Your review'), review.text)
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }))

    expect(await screen.findByText('Your review has been submitted.')).toBeInTheDocument()
    expect(screen.getByText(review.text)).toBeInTheDocument()
    expect(addReview).toHaveBeenCalledWith({
      orderId: 'order-1',
      rating: 5,
      text: review.text,
    })
    expect(onSuccess).toHaveBeenCalledWith(review)
    expect(screen.queryByRole('button', { name: 'Submit review' })).not.toBeInTheDocument()
  })
})
