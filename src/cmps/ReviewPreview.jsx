import { Star } from 'lucide-react'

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

function formatReviewDate(value) {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const seconds = (date.getTime() - Date.now()) / 1000
  const units = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30.44],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ]

  if (Math.abs(seconds) < 60)
    return { date, label: seconds < 0 ? 'just now' : 'in less than a minute' }

  try {
    const [unit, unitSeconds] = units.find(([, size]) => Math.abs(seconds) >= size) ?? units.at(-1)
    const formatter = new Intl.RelativeTimeFormat('en-US', { numeric: 'always' })
    const relativeValue =
      Math.sign(seconds) * Math.max(1, Math.round(Math.abs(seconds) / unitSeconds))
    return { date, label: formatter.format(relativeValue, unit) }
  } catch {
    try {
      return {
        date,
        label: date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
      }
    } catch {
      return { date, label: date.toISOString() }
    }
  }
}

export function ReviewPreview({ review }) {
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
  const date = formatReviewDate(review.createdAt || review.date)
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
              size={16}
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
            <time dateTime={date.date.toISOString()}>{date.label}</time>
          </>
        )}
      </div>
      <p className="review-preview-text">{text}</p>
    </article>
  )
}
