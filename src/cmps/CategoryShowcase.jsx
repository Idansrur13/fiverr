import { useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { categoryService } from '../services/category.service'
import { utilService } from '../services/util.service'

const CATEGORIES = categoryService.getCategories()

// The new fiverr.com home's All categories (#200): a tab per category and a masonry grid of
// the chosen category's subcategories. Everything leads to Explore of that category.
export function CategoryShowcase() {
  const [selectedSlug, setSelectedSlug] = useState(CATEGORIES[0].slug)
  const tabRefs = useRef({})
  const baseId = useId()
  const subcategories = categoryService.getSubcategories(selectedSlug)
  const exploreUrl = utilService.getExploreUrl({ category: selectedSlug })

  // ← → move between the tabs, Home / End jump to the first / last, like any tab list
  function onTabKeyDown(ev) {
    const idx = CATEGORIES.findIndex(({ slug }) => slug === selectedSlug)
    const nextIdxByKey = {
      ArrowRight: (idx + 1) % CATEGORIES.length,
      ArrowLeft: (idx - 1 + CATEGORIES.length) % CATEGORIES.length,
      Home: 0,
      End: CATEGORIES.length - 1,
    }
    const nextIdx = nextIdxByKey[ev.key]
    if (nextIdx === undefined) return
    ev.preventDefault()
    const nextSlug = CATEGORIES[nextIdx].slug
    setSelectedSlug(nextSlug)
    tabRefs.current[nextSlug]?.focus()
  }

  return (
    <section className="category-showcase" id="all-categories" aria-labelledby={`${baseId}-title`}>
      <h2 id={`${baseId}-title`} className="visually-hidden">
        All categories
      </h2>

      <div className="category-showcase-tabs" role="tablist" aria-label="Categories">
        {CATEGORIES.map(({ name, slug }) => {
          const isSelected = slug === selectedSlug
          return (
            <button
              key={slug}
              type="button"
              role="tab"
              id={`${baseId}-tab-${slug}`}
              ref={(el) => (tabRefs.current[slug] = el)}
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel`}
              tabIndex={isSelected ? 0 : -1}
              className={isSelected ? 'active' : ''}
              onClick={() => setSelectedSlug(slug)}
              onKeyDown={onTabKeyDown}
            >
              {name}
            </button>
          )
        })}
      </div>

      <div
        className="category-showcase-panel"
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${selectedSlug}`}
      >
        <ul className="category-showcase-grid">
          {subcategories.map(({ name, imgUrl, imgWidth, imgHeight }) => (
            <li key={name}>
              <Link to={exploreUrl} className="category-showcase-item">
                <img src={imgUrl} alt="" width={imgWidth} height={imgHeight} loading="lazy" />
                <span>{name}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link to={exploreUrl} className="category-showcase-explore">
          Explore category
        </Link>
      </div>
    </section>
  )
}
