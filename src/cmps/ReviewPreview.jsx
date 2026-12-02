import { Star } from 'lucide-react'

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

export function ReviewPreview({ review }) {
  const reviewer = review.by || review.reviewer || review.user || {}
  const name = reviewer.fullname || reviewer.name || 'Anonymous reviewer'
  const rating = Number(review.rating) || 0
  const reviewDate = parseReviewDate(review.createdAt || review.date)
  const date = formatReviewDate(reviewDate)
  const text = review.txt || review.text || ''

  return (
    <article className="review-preview">
      <header className="review-preview-header">
        {reviewer.imgUrl ? (
          <img className="review-preview-avatar" src={reviewer.imgUrl} alt="" />
        ) : (
          <span className="review-preview-avatar review-preview-avatar-fallback" aria-hidden="true">
            {name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="review-preview-reviewer">
          <strong>{name}</strong>
          {reviewer.country && <span>{reviewer.country}</span>}
        </div>
      </header>
      <div className="review-preview-rating">
        <span className="review-preview-stars" aria-label={`${rating} out of 5 stars`}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              size={16}
              fill={star <= Math.round(rating) ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          ))}
        </span>
        {date && <time dateTime={reviewDate.toISOString()}>{date}</time>}
      </div>
      <p className="review-preview-text">{text}</p>
    </article>
  )
}
