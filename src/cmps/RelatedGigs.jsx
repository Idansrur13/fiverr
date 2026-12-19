import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { GigPreview } from './GigPreview'
import { gigService } from '../services/gig.service'
import { userService } from '../services/user.service'

const MAX_RELATED_GIGS = 10

function getActiveGigs(gigs) {
  return Array.isArray(gigs) ? gigs.filter((gig) => !gig.status || gig.status === 'ACTIVE') : []
}

function useCarouselVisibility(ref) {
  const [isVisible, setIsVisible] = useState(false)
  const hasIntersectionObserver = typeof IntersectionObserver !== 'undefined'

  useEffect(() => {
    const element = ref.current
    if (!element || !hasIntersectionObserver) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px 0px' },
    )
    observer.observe(element)

    return () => observer.disconnect()
  }, [hasIntersectionObserver, ref])

  return isVisible || !hasIntersectionObserver
}

function RelatedGigCarousel({ type, gig }) {
  const sectionRef = useRef(null)
  const listRef = useRef(null)
  const isVisible = useCarouselVisibility(sectionRef)
  const [gigs, setGigs] = useState([])
  const [hasLoaded, setHasLoaded] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)
  const [arrowTop, setArrowTop] = useState(null)
  const isSellerCarousel = type === 'seller'
  const title = isSellerCarousel
    ? `More services by ${gig.owner?.fullname || 'this seller'}`
    : 'People who viewed this service also viewed'
  const isLoading = isVisible && !hasLoaded && !hasError

  useEffect(() => {
    if (!isVisible) return undefined

    let isCancelled = false

    const loadGigs = isSellerCarousel
      ? userService.getById(gig.owner?.id).then((seller) => seller.gigs || [])
      : gigService
          .query({ category: gig.category })
          .then((result) => (Array.isArray(result) ? result : result.gigs || []))

    loadGigs
      .then((loadedGigs) => {
        if (isCancelled) return
        const filteredGigs = getActiveGigs(loadedGigs).filter(
          (relatedGig) =>
            relatedGig.id !== gig.id &&
            (isSellerCarousel || relatedGig.owner?.id !== gig.owner?.id),
        )
        setGigs(isSellerCarousel ? filteredGigs : filteredGigs.slice(0, MAX_RELATED_GIGS))
      })
      .catch(() => {
        if (!isCancelled) setHasError(true)
      })
      .finally(() => {
        if (!isCancelled) {
          setHasLoaded(true)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [gig.category, gig.id, gig.owner?.id, isSellerCarousel, isVisible])

  const updateScrollState = useCallback(() => {
    const list = listRef.current
    if (!list) return
    setCanScrollPrev(list.scrollLeft > 0)
    setCanScrollNext(list.scrollLeft + list.clientWidth < list.scrollWidth - 1)
    // The arrows sit in the middle of the card images, not of the whole cards (#241)
    const firstImage = list.querySelector('.gig-preview-media')
    if (firstImage?.offsetHeight) setArrowTop(firstImage.offsetHeight / 2)
  }, [])

  useEffect(() => {
    updateScrollState()
    window.addEventListener('resize', updateScrollState)
    return () => window.removeEventListener('resize', updateScrollState)
  }, [gigs, updateScrollState])

  function scroll(direction) {
    const list = listRef.current
    if (!list) return
    // One page is the cards in view plus the gap before the next card,
    // so the next page starts exactly at a card
    const cardsList = list.firstElementChild
    const gap = cardsList ? parseFloat(getComputedStyle(cardsList).columnGap) || 0 : 0
    list.scrollBy({ left: direction * (list.clientWidth + gap), behavior: 'smooth' })
  }

  if (hasLoaded && !hasError && gigs.length === 0) return null

  return (
    <section
      ref={sectionRef}
      className="related-gigs"
      aria-labelledby={`related-gigs-${type}-title`}
      aria-busy={isLoading}
    >
      <h2 className="related-gigs-title" id={`related-gigs-${type}-title`}>
        {title}
      </h2>
      {hasError ? (
        <p className="related-gigs-error" role="alert">
          Could not load related services. Please try again later.
        </p>
      ) : isLoading ? (
        <p className="related-gigs-loading" role="status">
          Loading services...
        </p>
      ) : (
        <div
          className="related-gigs-carousel"
          style={arrowTop ? { '--related-gigs-arrow-top': `${arrowTop}px` } : undefined}
        >
          {/* An arrow shows only when there's more to scroll that way, never a grey one (#241) */}
          {canScrollPrev && (
            <button
              type="button"
              className="carousel-arrow related-gigs-arrow prev"
              aria-label="Previous gigs"
              onClick={() => scroll(-1)}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
          )}
          <div className="related-gigs-viewport" ref={listRef} onScroll={updateScrollState}>
            <div className="related-gigs-list">
              {gigs.map((relatedGig) => (
                <GigPreview key={relatedGig.id} gig={relatedGig} />
              ))}
            </div>
          </div>
          {canScrollNext && (
            <button
              type="button"
              className="carousel-arrow related-gigs-arrow next"
              aria-label="Next gigs"
              onClick={() => scroll(1)}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export function RelatedGigs({ gig }) {
  if (!gig?.id) return null

  return (
    <>
      {gig.owner?.id && <RelatedGigCarousel key={`${gig.id}-seller`} type="seller" gig={gig} />}
      {gig.category && <RelatedGigCarousel key={`${gig.id}-category`} type="category" gig={gig} />}
    </>
  )
}
