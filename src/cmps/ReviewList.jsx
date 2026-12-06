import { useState } from 'react'
import { Search } from 'lucide-react'
import { ReviewPreview } from './ReviewPreview'

const INITIAL_REVIEW_COUNT = 5
const SORT_OPTIONS = [
  { value: 'relevant', label: 'Most relevant' },
  { value: 'recent', label: 'Most recent' },
]

function getReviewTime(review) {
  const time = new Date(review.createdAt || review.date || 0).getTime()
  return Number.isNaN(time) ? 0 : time
}

function matchesSearch(review, searchTxt) {
  if (!searchTxt) return true
  const reviewer = review.by || review.reviewer || review.user || {}
  const searchable = [review.txt, review.text, reviewer.fullname, reviewer.name]
    .filter((value) => typeof value === 'string')
    .join(' ')
    .toLowerCase()
  return searchable.includes(searchTxt.toLowerCase())
}

export function ReviewList({ reviews = [] }) {
  const [showAll, setShowAll] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [searchTxt, setSearchTxt] = useState('')
  const [sortBy, setSortBy] = useState(SORT_OPTIONS[0].value)

  if (!reviews.length) {
    return (
      <section className="review-list" aria-label="Reviews">
        <p className="review-list-empty">No reviews yet.</p>
      </section>
    )
  }

  const matchingReviews = reviews.filter((review) => matchesSearch(review, searchTxt))
  const sortedReviews =
    sortBy === 'recent'
      ? [...matchingReviews].sort((a, b) => getReviewTime(b) - getReviewTime(a))
      : matchingReviews
  const visibleReviews = showAll ? sortedReviews : sortedReviews.slice(0, INITIAL_REVIEW_COUNT)

  function onSearch(ev) {
    ev.preventDefault()
    setSearchTxt(searchInput.trim())
  }

  return (
    <section className="review-list" aria-label="Reviews">
      <div className="review-list-toolbar">
        <form
          className="review-list-search"
          role="search"
          aria-label="Review search"
          onSubmit={onSearch}
        >
          <input
            type="search"
            placeholder="Search reviews"
            aria-label="Search reviews"
            value={searchInput}
            onChange={(ev) => setSearchInput(ev.target.value)}
          />
          <button type="submit" aria-label="Search">
            <Search size={16} aria-hidden="true" />
          </button>
        </form>
        <label className="review-list-sort">
          <span>Sort By</span>
          <select value={sortBy} onChange={(ev) => setSortBy(ev.target.value)}>
            {SORT_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {visibleReviews.length ? (
        <div className="review-list-items">
          {visibleReviews.map((review, idx) => (
            <ReviewPreview
              key={review.id || `${review.createdAt || 'review'}-${idx}`}
              review={review}
            />
          ))}
        </div>
      ) : (
        <p className="review-list-empty">No reviews match your search.</p>
      )}
      {!showAll && sortedReviews.length > INITIAL_REVIEW_COUNT && (
        <button className="review-list-show-more" type="button" onClick={() => setShowAll(true)}>
          Show more
        </button>
      )}
    </section>
  )
}
