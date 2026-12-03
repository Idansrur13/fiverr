import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { GigList } from '../cmps/GigList'
import { GigFilter } from '../cmps/GigFilter'
import { SortBy } from '../cmps/SortBy'
import { Pagination } from '../cmps/Pagination'
import { loadGigsPage } from '../store/gig.actions'
import { gigService } from '../services/gig.service'
import { categoryService } from '../services/category.service'
import { useFilterSearchParams } from '../customHooks/useFilterSearchParams'

export function ExplorePage() {
  const [filterBy, setFilterParams] = useFilterSearchParams()
  const gigs = useSelector((storeState) => storeState.gigModule.gigs)
  const { total, page, pageCount } = useSelector((storeState) => storeState.gigModule.pageInfo)
  const pageRef = useRef(null)
  const stickyMarkerRef = useRef(null)
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const [priceRanges, setPriceRanges] = useState(null)
  const [isFilterStuck, setIsFilterStuck] = useState(false)

  useEffect(() => {
    let ignore = false

    async function onLoadGigs() {
      setIsLoading(true)
      setHasError(false)
      try {
        await loadGigsPage(filterBy)
      } catch {
        if (!ignore) setHasError(true)
      } finally {
        if (!ignore) setIsLoading(false)
      }
    }

    // The Budget ranges come from the same results without the price limits.
    // If they fail, the Budget panel still works with Custom only.
    gigService
      .getPriceRanges(filterBy)
      .then((ranges) => {
        if (!ignore) setPriceRanges(ranges)
      })
      .catch(() => {
        if (!ignore) setPriceRanges(null)
      })

    onLoadGigs()
    return () => {
      ignore = true
    }
  }, [filterBy])

  // The filter row sticks under the header. A 1px marker right above it leaves the
  // visible area (under the header) exactly when the row gets stuck, so it gets a shadow.
  useEffect(() => {
    const marker = stickyMarkerRef.current
    if (!marker || !('IntersectionObserver' in window)) return
    let observer = null

    function observe() {
      observer?.disconnect()
      const headerHeight = document.querySelector('.app-header')?.offsetHeight ?? 0
      observer = new IntersectionObserver(([entry]) => setIsFilterStuck(!entry.isIntersecting), {
        rootMargin: `-${headerHeight}px 0px 0px 0px`,
      })
      observer.observe(marker)
    }

    observe()
    // The header's height changes with the screen width
    window.addEventListener('resize', observe)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', observe)
    }
  }, [])

  // Page 1 isn't written to the URL, like every other default
  function onChangePage(newPage) {
    setFilterParams({ page: newPage > 1 ? String(newPage) : '' })
    pageRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="explore-page" ref={pageRef}>
      <h1>{getTitle(filterBy)}</h1>
      <div className="explore-page-sticky-marker" ref={stickyMarkerRef} aria-hidden="true" />
      <div className={`explore-page-filters ${isFilterStuck ? 'stuck' : ''}`}>
        <GigFilter filterBy={filterBy} priceRanges={priceRanges} onSetFilter={setFilterParams} />
      </div>
      {isLoading && <p className="explore-page-status">Loading…</p>}
      {!isLoading && hasError && (
        <p className="explore-page-status error">Couldn't load services. Please try again.</p>
      )}
      {!isLoading && !hasError && (
        <>
          <div className="explore-page-results-row">
            <p className="explore-page-count">
              {total} {total === 1 ? 'service' : 'services'} available
            </p>
            <SortBy filterBy={filterBy} onSetFilter={setFilterParams} />
          </div>
          <GigList gigs={gigs} />
          <Pagination page={page} pageCount={pageCount} onChangePage={onChangePage} />
        </>
      )}
    </section>
  )
}

// Like fiverr.com: "Results for logo", with only the search word bold and no quotes
function getTitle({ txt, category }) {
  if (txt) {
    return (
      <>
        Results for <b>{txt}</b>
      </>
    )
  }
  if (category) return categoryService.getCategoryName(category)
  return 'Explore'
}
