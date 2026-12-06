import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Home } from 'lucide-react'

import demoGigs from '../data/gigs.json'
import { loadGig } from '../store/gig.actions'
import { SET_GIG } from '../store/gig.reducer'
import { store } from '../store/store'
import { GigGallery } from '../cmps/GigGallery'
import { SellerOverview } from '../cmps/SellerOverview'
import { AboutSeller } from '../cmps/AboutSeller'
import { OrderCard } from '../cmps/OrderCard'
import { WishlistButton } from '../cmps/WishlistButton'
import { ReviewList } from '../cmps/ReviewList'
import { ReviewStats } from '../cmps/ReviewStats'
import { ReviewsSort } from '../cmps/ReviewsSort'
import { ComparePackages } from '../cmps/ComparePackages'
import { RelatedGigs } from '../cmps/RelatedGigs'
import { reviewService } from '../services/review.service'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const REVIEW_SORT_OPTIONS = ['relevant', 'recent']

function formatCategoryName(slug) {
  return slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export function GigDetailsPage() {
  const { gigId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const gig = useSelector((state) => state.gigModule.gig)
  const [loadedGigId, setLoadedGigId] = useState(null)
  const [reviewSort, setReviewSort] = useState('relevant')
  const [selectedRating, setSelectedRating] = useState(null)
  const [serverReviewSummary, setServerReviewSummary] = useState({
    gigId: null,
    reviews: [],
    total: 0,
  })
  const orderCardRef = useRef(null)

  useEffect(() => {
    window.scrollTo?.({ top: 0, behavior: 'auto' })
    let isCancelled = false

    loadGig(gigId)
      .catch(() => null)
      .finally(() => {
        if (!isCancelled) setLoadedGigId(gigId)
      })

    return () => {
      isCancelled = true
      store.dispatch({ type: SET_GIG, gig: null })
    }
  }, [gigId])

  const handleReviewsChange = useCallback(
    ({ reviews, total }) => setServerReviewSummary({ gigId, reviews, total }),
    [gigId],
  )

  if (loadedGigId !== gigId) return <div className="loader">Loading...</div>
  if (gig?.id !== gigId) return <div className="error-msg">Gig not found</div>

  const { title, description, category, owner, images } = gig
  const packages = gig.packages || []
  const selectedPackageTier = searchParams.get('package')
  const selectedPackageIdx = Math.max(
    0,
    packages.findIndex((pkg) => pkg.tier === selectedPackageTier),
  )
  const demoReviews = demoGigs.find((demoGig) => demoGig.id === gigId)?.reviews
  const localReviews = Array.isArray(gig.reviews) ? gig.reviews : demoReviews || []
  const isServerGig = UUID_REGEX.test(gigId)
  const displayedLocalReviews = sortLocalReviews(
    localReviews.filter(
      (review) => selectedRating == null || Number(review.rating) === selectedRating,
    ),
    reviewSort,
  )
  const reviewStatsReviews =
    isServerGig && serverReviewSummary.gigId === gigId
      ? serverReviewSummary.reviews
      : localReviews
  const reviewStatsTotal =
    isServerGig && serverReviewSummary.gigId === gigId
      ? serverReviewSummary.total
      : localReviews.length
  const { avg: rating, total: reviewsCount } = reviewService.getStats(localReviews)

  function selectPackage(tier) {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('package', tier)
    setSearchParams(nextParams, { replace: true })
  }

  function selectPackageAndScroll(tier) {
    selectPackage(tier)
    orderCardRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="gig-details-page">
      <div className="gig-details-main">
        {category && (
          <nav className="gig-breadcrumbs" aria-label="Breadcrumb">
            <Link to="/" aria-label="Home">
              <Home size={16} />
            </Link>
            <span className="separator"> / </span>
            <Link to={`/explore?category=${category}`}>{formatCategoryName(category)}</Link>
          </nav>
        )}

        <div className="gig-details-title-row">
          <h1>{title}</h1>
          <WishlistButton gigId={gig.id} />
        </div>
        <SellerOverview owner={owner} rating={rating} reviewsCount={reviewsCount} />
        <GigGallery images={images} />

        <section className="gig-about">
          <h2>About this gig</h2>
          <p>{description}</p>
        </section>

        {packages.length > 1 && (
          <ComparePackages
            packages={packages}
            selectedIdx={selectedPackageIdx}
            onSelect={selectPackageAndScroll}
          />
        )}

        <AboutSeller owner={owner} rating={rating} reviewsCount={reviewsCount} />

        <section id="gig-reviews" className="gig-reviews" aria-labelledby="gig-reviews-title">
          <h2 id="gig-reviews-title">Reviews</h2>
          <ReviewStats
            reviews={reviewStatsReviews}
            total={reviewStatsTotal}
            selectedRating={selectedRating}
            onRatingChange={setSelectedRating}
          />
          <div className="review-list-toolbar">
            <ReviewsSort
              sort={reviewSort}
              onSortChange={(sort) => {
                if (REVIEW_SORT_OPTIONS.includes(sort)) setReviewSort(sort)
              }}
            />
          </div>
          <ReviewList
            gigId={isServerGig ? gigId : undefined}
            reviews={displayedLocalReviews}
            sort={reviewSort}
            rating={selectedRating}
            onReviewsChange={handleReviewsChange}
          />
        </section>
        <RelatedGigs gig={gig} />
      </div>
      <aside className="gig-details-sidebar">
        <OrderCard
          gig={gig}
          cardRef={orderCardRef}
          selectedPackageTier={selectedPackageTier}
          onPackageSelect={selectPackage}
        />
      </aside>
    </section>
  )
}

function sortLocalReviews(reviews, sort) {
  const sortedReviews = [...reviews]
  return sortedReviews.sort((a, b) => {
    const dateDifference =
      new Date(b.createdAt || b.date || 0).getTime() -
      new Date(a.createdAt || a.date || 0).getTime()
    if (sort === 'recent') return dateDifference
    const textLengthDifference = (b.txt || b.text || '').length - (a.txt || a.text || '').length
    return textLengthDifference || dateDifference
  })
}
