import { useState } from 'react'
import { Star, ThumbsDown, ThumbsUp } from 'lucide-react'

const COUNTRY_FLAGS = {
  Canada: '🇨🇦',
  France: '🇫🇷',
  Germany: '🇩🇪',
  Israel: '🇮🇱',
  Italy: '🇮🇹',
  Poland: '🇵🇱',
  'United Kingdom': '🇬🇧',
  'United States': '🇺🇸',
}

const RELATIVE_TIME_UNITS = [
  ['year', 365.25 * 24 * 60 * 60],
  ['month', 30.44 * 24 * 60 * 60],
  ['week', 7 * 24 * 60 * 60],
  ['day', 24 * 60 * 60],
  ['hour', 60 * 60],
  ['minute', 60],
]

function parseReviewDate(value) {
  if (!value) return ''

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatReviewDate(date) {
  if (!date) return ''

  const deltaSeconds = (date.getTime() - Date.now()) / 1000
  if (Math.abs(deltaSeconds) < 60) {
    return deltaSeconds > 0 ? 'in less than a minute' : 'just now'
  }

  try {
    const formatter = new Intl.RelativeTimeFormat('en-US', { numeric: 'always' })
    const [unit, unitSeconds] = RELATIVE_TIME_UNITS.find(
      ([, seconds]) => Math.abs(deltaSeconds) >= seconds,
    )
    return formatter.format(Math.round(deltaSeconds / unitSeconds), unit)
  } catch {
    try {
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    } catch {
      return date.toISOString().slice(0, 10)
    }
  }
}

const HELPFUL_OPTIONS = [
  { value: 'yes', label: 'Yes', icon: <ThumbsUp size={16} aria-hidden="true" /> },
  { value: 'no', label: 'No', icon: <ThumbsDown size={16} aria-hidden="true" /> },
]

export function ReviewPreview({ review }) {
  const [helpfulVote, setHelpfulVote] = useState('')
  const reviewer = review.by || review.reviewer || review.user || {}
  const name = (reviewer.fullname || reviewer.name || '').trim() || 'Anonymous reviewer'
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
  const parsedRating = Number(review.rating)
  const rating = Number.isFinite(parsedRating) ? Math.min(5, Math.max(0, parsedRating)) : 0
  const reviewDate = parseReviewDate(review.createdAt || review.date)
  const date = formatReviewDate(reviewDate)
  const text = review.txt || review.text || ''
  const country = typeof reviewer.country === 'string' ? reviewer.country.trim() : ''
  const flag = Object.hasOwn(COUNTRY_FLAGS, country) ? COUNTRY_FLAGS[country] : ''

  return (
    <article className="review-preview">
      <header className="review-preview-header">
        {reviewer.imgUrl ? (
          <img className="review-preview-avatar" src={reviewer.imgUrl} alt="" />
        ) : (
          <span className="review-preview-avatar review-preview-avatar-fallback" aria-hidden="true">
            {initials}
          </span>
        )}
        <div className="review-preview-reviewer">
          <strong>{name}</strong>
          {country && (
            <span className="review-preview-country">
              {flag && <span aria-hidden="true">{flag}</span>}
              {country}
            </span>
          )}
        </div>
      </header>
      <div className="review-preview-rating">
        <span
          className="review-preview-stars"
          role="img"
          aria-label={`${rating.toFixed(1)} out of 5 stars`}
        >
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              size={15}
              fill={star <= Math.round(rating) ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          ))}
        </span>
        <strong className="review-preview-rating-value">{rating.toFixed(1)}</strong>
        {date && (
          <>
            <span className="review-preview-date-separator" aria-hidden="true">
              ·
            </span>
            <time dateTime={reviewDate.toISOString()}>{date}</time>
          </>
        )}
      </div>
      <p className="review-preview-text">{text}</p>
      <div className="review-preview-helpful" role="group" aria-label="Was this review helpful?">
        <span>Helpful?</span>
        {HELPFUL_OPTIONS.map(({ value, label, icon }) => (
          <button
            key={value}
            type="button"
            className={helpfulVote === value ? 'active' : ''}
            aria-pressed={helpfulVote === value}
            onClick={() => setHelpfulVote((prevVote) => (prevVote === value ? '' : value))}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>
    </article>
  )
}
