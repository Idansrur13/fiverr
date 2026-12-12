import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { categoryService } from '../services/category.service'

const CATEGORIES = categoryService.getCategories()
const SCROLL_STEP_RATIO = 0.8

export function CategoryBar() {
  const selectedCategory = useSelector((storeState) => storeState.gigModule.filterBy.category)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // Active on Explore with that category, and on the category's own page
  const categoryPageSlug = pathname.match(/^\/categories\/([^/]+)/)?.[1]
  const activeSlug = pathname === '/explore' ? selectedCategory : (categoryPageSlug ?? '')
  const listRef = useRef(null)
  const [scrollEdges, setScrollEdges] = useState({ canScrollPrev: false, canScrollNext: false })

  const updateScrollEdges = useCallback(() => {
    const list = listRef.current
    if (!list) return
    const maxScrollLeft = list.scrollWidth - list.clientWidth
    setScrollEdges({
      canScrollPrev: list.scrollLeft > 1,
      canScrollNext: list.scrollLeft < maxScrollLeft - 1,
    })
  }, [])

  useEffect(() => {
    const list = listRef.current
    updateScrollEdges()
    list.addEventListener('scroll', updateScrollEdges, { passive: true })
    window.addEventListener('resize', updateScrollEdges)
    return () => {
      list.removeEventListener('scroll', updateScrollEdges)
      window.removeEventListener('resize', updateScrollEdges)
    }
  }, [updateScrollEdges])

  function scrollList(direction) {
    const list = listRef.current
    list.scrollBy({ left: direction * list.clientWidth * SCROLL_STEP_RATIO, behavior: 'smooth' })
  }

  // A main category opens its landing page, like fiverr.com (#147)
  function onSelectCategory(slug) {
    navigate(categoryService.getCategoryUrl(slug))
  }

  return (
    <nav className="category-bar" aria-label="Categories">
      <div className="category-bar-track">
        {scrollEdges.canScrollPrev && (
          <button
            type="button"
            className="category-bar-arrow prev"
            aria-label="Scroll categories left"
            tabIndex={-1}
            onClick={() => scrollList(-1)}
          >
            <ChevronLeft size={20} />
          </button>
        )}
        <ul ref={listRef}>
          {CATEGORIES.map(({ name, slug }) => (
            <li key={slug}>
              <button
                type="button"
                className={slug === activeSlug ? 'active' : ''}
                aria-pressed={slug === activeSlug}
                onClick={() => onSelectCategory(slug)}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
        {scrollEdges.canScrollNext && (
          <button
            type="button"
            className="category-bar-arrow next"
            aria-label="Scroll categories right"
            tabIndex={-1}
            onClick={() => scrollList(1)}
          >
            <ChevronRight size={20} />
          </button>
        )}
      </div>
    </nav>
  )
}
