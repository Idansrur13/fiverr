import { useState } from 'react'
import { Star } from 'lucide-react'
import { reviewService } from '../services/review.service'
import { ReviewPreview } from './ReviewPreview'

const MIN_REVIEW_LENGTH = 10
const MAX_REVIEW_LENGTH = 1000

export function ReviewForm({ orderId, onSuccess }) {
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [submittedReview, setSubmittedReview] = useState(null)
  const trimmedText = text.trim()
  const ratingError = hasSubmitted && (!rating ? 'Choose a rating from 1 to 5 stars.' : '')
  const textError =
    hasSubmitted && trimmedText.length < MIN_REVIEW_LENGTH
      ? 'Write at least 10 characters for your review.'
      : hasSubmitted && trimmedText.length > MAX_REVIEW_LENGTH
        ? 'Reviews must be 1000 characters or less.'
        : ''

  async function handleSubmit(event) {
    event.preventDefault()
    setHasSubmitted(true)
    setErrorMessage('')

    if (
      !rating ||
      trimmedText.length < MIN_REVIEW_LENGTH ||
      trimmedText.length > MAX_REVIEW_LENGTH
    ) {
      return
    }

    setIsSubmitting(true)
    try {
      const review = await reviewService.add({ orderId, rating, text: trimmedText })
      await onSuccess?.(review)
      setSubmittedReview(review)
    } catch (error) {
      setErrorMessage(getSubmissionError(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submittedReview) {
    return (
      <section className="review-form-success" aria-label="Your review" role="status">
        <p>Your review has been submitted.</p>
        <ReviewPreview review={submittedReview} />
      </section>
    )
  }

  return (
    <form className="review-form" onSubmit={handleSubmit} noValidate>
      <h2>Write a review</h2>
      <fieldset className="review-form-rating" disabled={isSubmitting}>
        <legend>Your rating</legend>
        <div className="review-form-stars">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`Rate ${value} out of 5 stars`}
              aria-pressed={rating === value}
              onClick={() => setRating(value)}
            >
              <Star size={28} fill={value <= rating ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          ))}
        </div>
        {ratingError && (
          <p className="review-form-error" role="alert">
            {ratingError}
          </p>
        )}
      </fieldset>

      <div className="review-form-field">
        <label htmlFor="review-text">Your review</label>
        <textarea
          id="review-text"
          value={text}
          maxLength={MAX_REVIEW_LENGTH}
          aria-invalid={Boolean(textError)}
          aria-describedby="review-text-hint review-text-error"
          disabled={isSubmitting}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="review-form-field-footer">
          <p id="review-text-hint">Share details about your experience (10–1000 characters).</p>
          <span>
            {text.length}/{MAX_REVIEW_LENGTH}
          </span>
        </div>
        {textError && (
          <p id="review-text-error" className="review-form-error" role="alert">
            {textError}
          </p>
        )}
      </div>

      {errorMessage && (
        <p className="review-form-error" role="alert">
          {errorMessage}
        </p>
      )}
      <button className="review-form-submit" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Submitting...' : 'Submit review'}
      </button>
    </form>
  )
}

function getSubmissionError(error) {
  const status = error?.response?.status || error?.status
  if (status === 400) return 'Check the rating and review length, then try again.'
  if (status === 401) return 'Please sign in again before submitting your review.'
  if (status === 403) return 'Only the buyer can review this order.'
  if (status === 409) return 'A review has already been submitted for this order.'
  return 'Could not submit your review. Please try again.'
}
