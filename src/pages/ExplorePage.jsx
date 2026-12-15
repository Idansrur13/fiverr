import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { GigList } from '../cmps/GigList'
import { Breadcrumb } from '../cmps/Breadcrumb'
import { GigListSkeleton } from '../cmps/GigListSkeleton'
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
  // The store's isLoading is true while a page loads (loadGigsPage); before the first
  // request it's false, so the page also waits for the first answer (hasLoaded)
  const isLoading = useSelector((storeState) => storeState.gigModule.isLoading)
  const [loadState, setLoadState] = useState({ hasLoaded: false, hasError: false })
  // "Try again" loads the same filter once more
  const [retryCount, setRetryCount] = useState(0)
  const [priceRanges, setPriceRanges] = useState(null)
  const [filterOptions, setFilterOptions] = useState(null)
  const [isFilterStuck, setIsFilterStuck] = useState(false)

  useEffect(() => {
    let ignore = false

    loadGigsPage(filterBy)
      .then(() => {
        if (!ignore) setLoadState({ hasLoaded: true, hasError: false })
      })
      .catch(() => {
        if (!ignore) setLoadState({ hasLoaded: true, hasError: true })
      })

    return () => {
      ignore = true
    }
  }, [filterBy, retryCount])

  // The Budget ranges come from the same results without the price limits, so they depend
  // only on the search, the category and the delivery time (not on the page, the sort or
  // the budget itself). If they fail, the Budget panel still works with Custom only.
  const { txt, category, daysToMake } = filterBy
  const categoryInfo = category ? categoryService.getCategory(category) : null
  useEffect(() => {
    let ignore = false
    gigService
      .getPriceRanges({ txt, category, daysToMake })
      .then((ranges) => {
        if (!ignore) setPriceRanges(ranges)
      })
      .catch(() => {
        if (!ignore) setPriceRanges(null)
      })
    return () => {
      ignore = true
    }
  }, [txt, category, daysToMake])

  // The Seller details panel's languages and countries, for the same search and category
  useEffect(() => {
    let ignore = false
    gigService
      .getFilterOptions({ txt, category })
      .then((options) => {
        if (!ignore) setFilterOptions(options)
      })
      .catch(() => {
        if (!ignore) setFilterOptions(null)
      })
    return () => {
      ignore = true
    }
  }, [txt, category])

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
      {/* Like a fiverr.com category page: the breadcrumb above the title and a short line
          under it, only when a category is chosen (#204) */}
      {category && (
        <Breadcrumb
          className="explore-page-breadcrumb"
          items={[
            {
              label: categoryService.getCategoryName(category),
              to: categoryService.getCategoryUrl(category),
            },
          ]}
        />
      )}
      <h1 className={filterBy.txt ? 'page-title explore-page-search-title' : 'page-title'}>
        {getTitle(filterBy)}
      </h1>
      {categoryInfo && !filterBy.txt && (
        <p className="explore-page-description">{categoryInfo.tagline}</p>
      )}
      <div className="explore-page-sticky-marker" ref={stickyMarkerRef} aria-hidden="true" />
      <div className={`explore-page-filters ${isFilterStuck ? 'stuck' : ''}`}>
        <GigFilter
          filterBy={filterBy}
          priceRanges={priceRanges}
          filterOptions={filterOptions}
          onSetFilter={setFilterParams}
        />
      </div>
      {(isLoading || !loadState.hasLoaded) && <GigListSkeleton />}
      {!isLoading && loadState.hasError && (
        <div className="explore-page-error" role="alert">
          <p>Couldn't load services. Please check your connection and try again.</p>
          <button type="button" onClick={() => setRetryCount((count) => count + 1)}>
            Try again
          </button>
        </div>
      )}
      {!isLoading && loadState.hasLoaded && !loadState.hasError && total === 0 && (
        <div className="explore-page-empty">
          <h2>No services found for your search</h2>
          <p>Try a different search, or remove some of the filters.</p>
          {hasFilters(filterBy) && (
            <button type="button" onClick={() => setFilterParams(CLEARED_FILTERS)}>
              Clear filters
            </button>
          )}
        </div>
      )}
      {!isLoading && loadState.hasLoaded && !loadState.hasError && total > 0 && (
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

// "Clear filters" on the empty state: every filter goes, the search text stays
const CLEARED_FILTERS = {
  category: '',
  minPrice: '',
  maxPrice: '',
  daysToMake: '',
  level: '',
  language: '',
  country: '',
}

function hasFilters(filterBy) {
  return Object.keys(CLEARED_FILTERS).some((key) => filterBy[key])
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
