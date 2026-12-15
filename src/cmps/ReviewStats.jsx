import { Star } from 'lucide-react'
import { reviewService } from '../services/review.service'

const RATINGS = [5, 4, 3, 2, 1]
const RATING_BREAKDOWN_FIELDS = [
  ['communication', 'Communication'],
  ['quality', 'Quality of delivery'],
  ['value', 'Value of delivery'],
]

// The stats come from the whole gig (rating, total and counts from the API, #196), so they do not
// change with the loaded reviews page or the selected star filter.
export function ReviewStats({
  reviews = [],
  rating,
  total: reviewsCount,
  counts: starCounts,
  selectedRating = null,
  onRatingChange,
}) {
  const stats = reviewService.getStats(reviews)
  const avg = rating ?? stats.avg
  const total = reviewsCount ?? stats.total
  const counts = starCounts ?? stats.counts
  const breakdown = getRatingBreakdown(reviews)
  const filledStars = Math.min(5, Math.max(0, Math.round(avg)))

  return (
    <section className="review-stats" aria-label="Review ratings">
      <div className="review-stats-heading">
        <h3>
          {total.toLocaleString('en-US')} {total === 1 ? 'review' : 'reviews'} for this Gig
        </h3>
        <div
          className="review-stats-summary"
          role="img"
          aria-label={`Rated ${avg.toFixed(1)} out of 5`}
        >
          <span className="review-stats-stars" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star key={star} size={16} fill={star <= filledStars ? 'currentColor' : 'none'} />
            ))}
          </span>
          <strong>{avg.toFixed(1)}</strong>
        </div>
      </div>

      <div className={`review-stats-content${breakdown.length ? ' has-breakdown' : ''}`}>
        <div className="review-stats-distribution">
          {RATINGS.map((rating) => {
            const count = counts[rating]
            const percentage = total ? (count / total) * 100 : 0

            return (
              <button
                className={`review-stats-row${selectedRating === rating ? ' is-active' : ''}`}
                key={rating}
                type="button"
                aria-pressed={selectedRating === rating}
                onClick={() => onRatingChange?.(selectedRating === rating ? null : rating)}
              >
                <span className={`review-stats-label${count ? '' : ' is-empty'}`}>
                  {rating} {rating === 1 ? 'Star' : 'Stars'}
                </span>
                <div
                  className="review-stats-track"
                  role="progressbar"
                  aria-label={`${rating} star reviews`}
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={count}
                >
                  <span className="review-stats-bar" style={{ width: `${percentage}%` }} />
                </div>
                <span className="review-stats-count">({count.toLocaleString('en-US')})</span>
              </button>
            )
          })}
        </div>

        {!!breakdown.length && (
          <div className="review-stats-breakdown" aria-label="Rating breakdown">
            <h4>Rating Breakdown</h4>
            {breakdown.map(({ label, average }) => (
              <div className="review-stats-breakdown-row" key={label}>
                <span>{label}</span>
                <strong>{average.toFixed(1)}</strong>
                <Star size={14} fill="currentColor" aria-hidden="true" />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function getRatingBreakdown(reviews) {
  return RATING_BREAKDOWN_FIELDS.flatMap(([field, label]) => {
    const values = reviews
      .map((review) => Number(review.ratingBreakdown?.[field] ?? review[field]))
      .filter((value) => Number.isFinite(value) && value >= 1 && value <= 5)

    if (!values.length) return []
    return [{ label, average: values.reduce((sum, value) => sum + value, 0) / values.length }]
  })
}
