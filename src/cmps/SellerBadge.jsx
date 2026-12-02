import { Star } from 'lucide-react'
import { userService } from '../services/user.service'

export function SellerBadge({ level, rating, reviewsCount, showReviews = true, reviewsHref }) {
  const badgeLabel = userService.getLevelLabel(level) || level
  const isTopRated = level?.toLowerCase().replace('_', '-') === 'top-rated'
  const filledStars = Math.min(5, Math.max(0, Math.round(rating)))
  const reviewLabel = reviewsCount === 1 ? 'review' : 'reviews'
  const formattedCount = reviewsCount?.toLocaleString('en-US')
  const reviewsCountText = reviewsHref
    ? `(${formattedCount} ${reviewLabel})`
    : `(${formattedCount})`

  return (
    <div className="seller-badge">
      {level && (
        <span className={`badge-label ${level.toLowerCase().replace('_', '-')}`}>
          {badgeLabel}
          {isTopRated && (
            <span className="badge-diamonds" aria-hidden="true">
              {' ◆◆◆'}
            </span>
          )}
        </span>
      )}
      {rating != null && (
        <span className="badge-rating">
          <span className="rating-stars" aria-hidden="true">
            {Array.from({ length: 5 }, (_, idx) => (
              <Star
                key={idx}
                className={`star-icon ${idx < filledStars ? 'filled' : 'empty'}`}
                size={12}
                fill="currentColor"
              />
            ))}
          </span>
          <strong className="rating-value">{rating.toFixed(1)}</strong>
          {showReviews &&
            reviewsCount != null &&
            (reviewsHref ? (
              <a
                className="reviews-count"
                href={reviewsHref}
                aria-label={`${reviewsCount} ${reviewLabel}`}
              >
                {reviewsCountText}
              </a>
            ) : (
              <span className="reviews-count">{reviewsCountText}</span>
            ))}
        </span>
      )}
    </div>
  )
}
