import { useEffect, useRef, useState } from 'react'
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
import { GigSaveShare } from '../cmps/GigSaveShare'
import { ReviewList } from '../cmps/ReviewList'
import { ReviewStats } from '../cmps/ReviewStats'
import { ComparePackages } from '../cmps/ComparePackages'
import { RelatedGigs } from '../cmps/RelatedGigs'
import { recentlyViewedService } from '../services/recently-viewed.service'
import { categoryService } from '../services/category.service'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const REVIEW_SORT_OPTIONS = ['relevant', 'recent']

export function GigDetailsPage() {
  const { gigId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const gig = useSelector((state) => state.gigModule.gig)
  const userId = useSelector((state) => state.userModule.user?.id)
  const [loadedGigId, setLoadedGigId] = useState(null)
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

  // A gig a logged in user opens goes to the home page's "Recently viewed" (#148)
  useEffect(() => {
    if (userId && gig?.id === gigId) recentlyViewedService.add(userId, gig)
  }, [userId, gig, gigId])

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
  const rating = gig.rating ?? 0
  const reviewsCount = gig.reviewsCount ?? 0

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
        <div className="gig-details-top">
          {category && (
            <nav className="gig-breadcrumbs" aria-label="Breadcrumb">
              <Link to="/" aria-label="Home">
                <Home size={16} />
              </Link>
              <span className="separator" aria-hidden="true">
                /
              </span>
              <Link to={`/explore?category=${category}`}>
                {categoryService.getCategoryName(category)}
              </Link>
            </nav>
          )}
        </div>

        <div className="gig-overview">
          <h1 className="gig-page-title">{title}</h1>
          <SellerOverview owner={owner} rating={rating} reviewsCount={reviewsCount} />
        </div>

        <GigGallery images={images} />

        <section className="gig-about">
          <h2>About this gig</h2>
          <p>{description}</p>
        </section>

        <AboutSeller owner={owner} rating={rating} reviewsCount={reviewsCount} />

        {packages.length > 1 && (
          <ComparePackages
            packages={packages}
            selectedIdx={selectedPackageIdx}
            onSelect={selectPackageAndScroll}
          />
        )}

        <section id="gig-reviews" className="gig-reviews" aria-labelledby="gig-reviews-title">
          <h2 id="gig-reviews-title">Reviews</h2>
          {/* key: a new gig starts with the default sort and no star filter */}
          <GigReviews key={gigId} gig={gig} localReviews={localReviews} />
        </section>
        <RelatedGigs gig={gig} />
      </div>
      <aside className="gig-details-sidebar">
        <GigSaveShare gig={gig} />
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

function GigReviews({ gig, localReviews }) {
  const [reviewSort, setReviewSort] = useState('relevant')
  const [selectedRating, setSelectedRating] = useState(null)
  const isServerGig = UUID_REGEX.test(gig.id)
  const displayedLocalReviews = isServerGig
    ? []
    : sortLocalReviews(
        localReviews.filter(
          (review) => selectedRating == null || Number(review.rating) === selectedRating,
        ),
        reviewSort,
      )

  return (
    <>
      <ReviewStats
        reviews={localReviews}
        rating={gig.rating}
        total={gig.reviewsCount}
        counts={gig.starCounts}
        selectedRating={selectedRating}
        onRatingChange={setSelectedRating}
      />
      <ReviewList
        gigId={isServerGig ? gig.id : undefined}
        reviews={displayedLocalReviews}
        sort={reviewSort}
        onSortChange={(sort) => {
          if (REVIEW_SORT_OPTIONS.includes(sort)) setReviewSort(sort)
        }}
        rating={selectedRating}
      />
    </>
  )
}
