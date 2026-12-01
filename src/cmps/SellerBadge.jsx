import { Star } from 'lucide-react'
import { userService } from '../services/user.service'

export function SellerBadge({ level, rating, reviewsCount, reviewsHref, showReviews = true }) {
  const badgeLabel = userService.getLevelLabel(level) || level
  const numericRating = Number(rating)
  const hasRating = rating != null && String(rating).trim() !== '' && Number.isFinite(numericRating)
  const fullStars = hasRating ? Math.max(0, Math.min(5, Math.round(numericRating))) : 0

  return (
    <div className="seller-badge">
      {level && (
        <span className={`badge-label ${level.toLowerCase().replace('_', '-')}`}>
          {badgeLabel}
          {level === 'TOP_RATED' && (
            <span className="badge-decoration" aria-hidden="true">
              {' ◆◆◆'}
            </span>
          )}
        </span>
      )}
      {hasRating && (
        <span className="badge-rating">
          <span
            className="rating-value-group"
            role="img"
            aria-label={`${numericRating.toFixed(1)} out of 5 stars`}
          >
            <span className="rating-stars" aria-hidden="true">
              {Array.from({ length: 5 }, (_, index) => (
                <Star
                  key={index}
                  className={`star-icon ${index < fullStars ? 'is-full' : 'is-empty'}`}
                  size={16}
                  fill={index < fullStars ? 'currentColor' : 'none'}
                />
              ))}
            </span>
            <strong className="rating-value">{numericRating.toFixed(1)}</strong>
          </span>
          {showReviews &&
            reviewsCount != null &&
            (reviewsHref ? (
              <a className="reviews-count" href={reviewsHref}>
                {formatReviewsCount(reviewsCount)}
              </a>
            ) : (
              <span className="reviews-count">{formatReviewsCount(reviewsCount)}</span>
            ))}
        </span>
      )}
    </div>
  )
}

function formatReviewsCount(value) {
  const count = Number(value)
  const safeCount = Number.isFinite(count) ? count : 0
  return `(${safeCount.toLocaleString()} ${safeCount === 1 ? 'review' : 'reviews'})`
}
