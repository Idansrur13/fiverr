import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { ReviewPreview } from './ReviewPreview'
import { reviewService } from '../services/review.service'

const PAGE_SIZE = 5
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const REVIEW_SORT_OPTIONS = [
  { value: 'relevant', label: 'Most relevant' },
  { value: 'recent', label: 'Most recent' },
]

function matchesSearch(review, searchTxt) {
  if (!searchTxt) return true
  const reviewer = review.by || review.reviewer || review.user || {}
  const searchable = [review.txt, review.text, reviewer.fullname, reviewer.name]
    .filter((value) => typeof value === 'string')
    .join(' ')
    .toLowerCase()
  return searchable.includes(searchTxt.toLowerCase())
}

// Database gigs (uuid) load their reviews page by page from GET /api/gigs/:id/reviews with the
// sort, star filter and search. Local gigs get their reviews (already sorted and filtered by
// stars) in `reviews`, and the search and paging happen here.
export function ReviewList({
  gigId,
  reviews = [],
  sort = 'relevant',
  onSortChange,
  rating = null,
}) {
  const isServerGig = UUID_REGEX.test(gigId || '')
  const [searchInput, setSearchInput] = useState('')
  const [searchTxt, setSearchTxt] = useState('')
  const [serverPage, setServerPage] = useState({
    reviews: [],
    page: 1,
    total: 0,
    hasMore: false,
    isLoading: isServerGig,
    error: '',
    queryKey: null,
  })
  const [localPageState, setLocalPageState] = useState({ queryKey: null, page: 1 })
  const requestSequenceRef = useRef(0)
  const queryKey = JSON.stringify([gigId, sort, rating, searchTxt])

  useEffect(() => {
    if (!isServerGig) return undefined

    let isCancelled = false
    const requestSequence = ++requestSequenceRef.current
    const key = JSON.stringify([gigId, sort, rating, searchTxt])
    reviewService
      .getByGig(gigId, { sort, rating, q: searchTxt, page: 1 })
      .then((response) => {
        if (isCancelled || requestSequence !== requestSequenceRef.current) return
        setServerPage({
          ...normalizeReviewsPage(response),
          page: 1,
          isLoading: false,
          error: '',
          queryKey: key,
        })
      })
      .catch(() => {
        if (isCancelled || requestSequence !== requestSequenceRef.current) return
        setServerPage({
          reviews: [],
          page: 1,
          total: 0,
          hasMore: false,
          isLoading: false,
          error: 'Could not load reviews.',
          queryKey: key,
        })
      })

    return () => {
      isCancelled = true
    }
  }, [gigId, isServerGig, rating, sort, searchTxt])

  const isCurrentQuery = serverPage.queryKey === queryKey
  const matchingLocalReviews = isServerGig
    ? []
    : reviews.filter((review) => matchesSearch(review, searchTxt))
  const localPage = localPageState.queryKey === queryKey ? localPageState.page : 1
  const visibleReviews = isServerGig
    ? isCurrentQuery
      ? serverPage.reviews
      : []
    : matchingLocalReviews.slice(0, localPage * PAGE_SIZE)
  const hasMore = isServerGig
    ? isCurrentQuery && serverPage.hasMore
    : matchingLocalReviews.length > visibleReviews.length
  const isLoading = isServerGig && (!isCurrentQuery || serverPage.isLoading)
  const error = isServerGig && isCurrentQuery ? serverPage.error : ''
  const hasNoReviewsAtAll =
    !rating &&
    !searchTxt &&
    !isLoading &&
    !error &&
    (isServerGig ? serverPage.total === 0 : reviews.length === 0)

  async function loadMore() {
    if (!isServerGig) {
      setLocalPageState({ queryKey, page: localPage + 1 })
      return
    }
    if (isLoading || !hasMore) return

    const requestSequence = requestSequenceRef.current
    setServerPage((current) => ({ ...current, isLoading: true, error: '' }))
    try {
      const response = await reviewService.getByGig(gigId, {
        sort,
        rating,
        q: searchTxt,
        page: serverPage.page + 1,
      })
      if (requestSequence !== requestSequenceRef.current) return
      const nextPage = normalizeReviewsPage(response)
      setServerPage((current) => ({
        ...nextPage,
        reviews: [...current.reviews, ...nextPage.reviews],
        page: current.page + 1,
        isLoading: false,
        error: '',
        queryKey,
      }))
    } catch {
      if (requestSequence !== requestSequenceRef.current) return
      setServerPage((current) => ({
        ...current,
        isLoading: false,
        error: 'Could not load more reviews. Please try again.',
      }))
    }
  }

  function onSearch(ev) {
    ev.preventDefault()
    setSearchTxt(searchInput.trim())
  }

  if (hasNoReviewsAtAll) {
    return (
      <section className="review-list" aria-label="Reviews">
        <p className="review-list-empty">No reviews yet.</p>
      </section>
    )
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
          <select value={sort} onChange={(ev) => onSortChange?.(ev.target.value)}>
            {REVIEW_SORT_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p className="review-list-error" role="alert">
          {error}
        </p>
      )}
      {isLoading && !visibleReviews.length && (
        <p className="review-list-loading" role="status">
          Loading reviews...
        </p>
      )}
      {visibleReviews.length > 0 && (
        <div className="review-list-items">
          {visibleReviews.map((review, idx) => (
            <ReviewPreview
              key={review.id || `${review.createdAt || 'review'}-${idx}`}
              review={review}
            />
          ))}
        </div>
      )}
      {!visibleReviews.length && !isLoading && !error && (
        <p className="review-list-empty">
          {searchTxt ? 'No reviews match your search.' : 'No reviews match this rating.'}
        </p>
      )}
      {hasMore && (
        <button
          className="review-list-show-more"
          type="button"
          onClick={loadMore}
          disabled={isLoading}
        >
          {isLoading && visibleReviews.length ? 'Loading reviews...' : 'Show More Reviews'}
        </button>
      )}
    </section>
  )
}

function normalizeReviewsPage(response) {
  if (Array.isArray(response)) {
    return { reviews: response, total: response.length, hasMore: false }
  }
  const pageReviews = Array.isArray(response?.reviews) ? response.reviews : []
  return {
    reviews: pageReviews,
    total: Number.isFinite(response?.total) ? response.total : pageReviews.length,
    hasMore: Boolean(response?.hasMore),
  }
}
