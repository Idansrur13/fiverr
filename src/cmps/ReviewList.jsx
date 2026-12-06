import { useEffect, useRef, useState } from 'react'
import { ReviewPreview } from './ReviewPreview'
import { reviewService } from '../services/review.service'

const PAGE_SIZE = 5
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function ReviewList({
  gigId,
  reviews = [],
  sort = 'relevant',
  rating = null,
  onReviewsChange,
}) {
  const isServerGig = UUID_REGEX.test(gigId || '')
  const [serverPage, setServerPage] = useState({
    reviews: [],
    page: 1,
    total: 0,
    hasMore: false,
    isLoading: isServerGig,
    error: '',
    gigId,
    sort,
    rating,
  })
  const [localPageState, setLocalPageState] = useState({ sort, rating, page: 1 })
  const onReviewsChangeRef = useRef(onReviewsChange)
  const requestSequenceRef = useRef(0)

  useEffect(() => {
    onReviewsChangeRef.current = onReviewsChange
  }, [onReviewsChange])

  useEffect(() => {
    if (!isServerGig) return undefined

    let isCancelled = false
    const requestSequence = ++requestSequenceRef.current
    reviewService
      .getByGig(gigId, { sort, rating, page: 1 })
      .then((response) => {
        if (isCancelled || requestSequence !== requestSequenceRef.current) return
        const page = normalizeReviewsPage(response)
        setServerPage({
          ...page,
          page: 1,
          isLoading: false,
          error: '',
          gigId,
          sort,
          rating,
        })
        onReviewsChangeRef.current?.(page)
      })
      .catch(() => {
        if (!isCancelled && requestSequence === requestSequenceRef.current) {
          setServerPage({
            reviews: [],
            page: 1,
            total: 0,
            hasMore: false,
            isLoading: false,
            error: 'Could not load reviews.',
            gigId,
            sort,
            rating,
          })
          onReviewsChangeRef.current?.({ reviews: [], total: 0, hasMore: false })
        }
      })

    return () => {
      isCancelled = true
      if (requestSequence === requestSequenceRef.current) requestSequenceRef.current += 1
    }
  }, [gigId, isServerGig, rating, sort])

  async function loadMore() {
    if (!isServerGig) {
      setLocalPageState((current) => ({
        sort,
        rating,
        page: current.sort === sort && current.rating === rating ? current.page + 1 : 2,
      }))
      return
    }
    if (
      serverPage.isLoading ||
      !serverPage.hasMore ||
      serverPage.gigId !== gigId ||
      serverPage.sort !== sort ||
      serverPage.rating !== rating
    ) {
      return
    }

    const requestSequence = requestSequenceRef.current
    setServerPage((current) => ({ ...current, isLoading: true, error: '' }))
    try {
      const response = await reviewService.getByGig(gigId, {
        sort,
        rating,
        page: serverPage.page + 1,
      })
      if (requestSequence !== requestSequenceRef.current) return
      const nextPage = normalizeReviewsPage(response)
      const nextState = {
        ...nextPage,
        reviews: [...serverPage.reviews, ...nextPage.reviews],
        page: serverPage.page + 1,
        isLoading: false,
        error: '',
        gigId,
        sort,
        rating,
      }
      setServerPage(nextState)
      onReviewsChangeRef.current?.(nextState)
    } catch {
      if (requestSequence !== requestSequenceRef.current) return
      setServerPage((current) => ({
        ...current,
        isLoading: false,
        error: 'Could not load more reviews. Please try again.',
      }))
    }
  }

  const isCurrentQuery =
    serverPage.gigId === gigId && serverPage.sort === sort && serverPage.rating === rating
  const localPage =
    localPageState.sort === sort && localPageState.rating === rating ? localPageState.page : 1
  const visibleReviews = isServerGig
    ? isCurrentQuery
      ? serverPage.reviews
      : []
    : reviews.slice(0, localPage * PAGE_SIZE)
  const hasMore = isServerGig
    ? isCurrentQuery && serverPage.hasMore
    : reviews.length > visibleReviews.length
  const isLoading = isServerGig && (!isCurrentQuery || serverPage.isLoading)

  if (!visibleReviews.length && !isLoading) {
    return (
      <section className="review-list" aria-label="Reviews">
        {isCurrentQuery && serverPage.error && (
          <p className="review-list-error" role="alert">
            {serverPage.error}
          </p>
        )}
        <p className="review-list-empty">
          {rating ? 'No reviews match this rating.' : 'No reviews yet.'}
        </p>
      </section>
    )
  }

  return (
    <section className="review-list" aria-label="Reviews">
      {isCurrentQuery && serverPage.error && (
        <p className="review-list-error" role="alert">
          {serverPage.error}
        </p>
      )}
      {isLoading && !visibleReviews.length && (
        <p className="review-list-loading" role="status">
          Loading reviews...
        </p>
      )}
      <div className="review-list-items">
        {visibleReviews.map((review, idx) => (
          <ReviewPreview
            key={review.id || `${review.createdAt || 'review'}-${idx}`}
            review={review}
          />
        ))}
      </div>
      {hasMore && (
        <button
          className="review-list-show-more"
          type="button"
          onClick={loadMore}
          disabled={isLoading}
        >
          {isLoading ? 'Loading reviews...' : 'Show More Reviews'}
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
