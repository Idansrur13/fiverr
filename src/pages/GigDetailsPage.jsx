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
import { reviewService } from '../services/review.service'
import { recentlyViewedService } from '../services/recently-viewed.service'
import { categoryService } from '../services/category.service'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function GigDetailsPage() {
  const { gigId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const gig = useSelector((state) => state.gigModule.gig)
  const userId = useSelector((state) => state.userModule.user?.id)
  const [loadedGigId, setLoadedGigId] = useState(null)
  const [serverReviewState, setServerReviewState] = useState({
    gigId: null,
    reviews: [],
    error: '',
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

  useEffect(() => {
    let isCancelled = false

    if (!UUID_REGEX.test(gigId)) return

    reviewService
      .getByGig(gigId)
      .then((reviews) => {
        if (!isCancelled) setServerReviewState({ gigId, reviews, error: '' })
      })
      .catch(() => {
        if (!isCancelled) {
          setServerReviewState({
            gigId,
            reviews: [],
            error: 'Could not load the latest reviews.',
          })
        }
      })

    return () => {
      isCancelled = true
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
  const serverReviews = serverReviewState.gigId === gigId ? serverReviewState.reviews : []
  const localReviewIds = new Set(localReviews.map((review) => review.id))
  const reviews = [
    ...localReviews,
    ...serverReviews.filter((review) => !localReviewIds.has(review.id)),
  ]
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
          {serverReviewState.gigId === gigId && serverReviewState.error && (
            <p className="gig-reviews-error" role="alert">
              {serverReviewState.error}
            </p>
          )}
          <ReviewStats
            reviews={reviews}
            rating={gig.rating}
            total={gig.reviewsCount}
            counts={gig.starCounts}
          />
          <ReviewList reviews={reviews} />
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
