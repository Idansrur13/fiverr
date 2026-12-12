import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

// A horizontal list with round arrows and no loop (#89), shared by Popular services and the
// logged in home page's carousels (#148): each arrow shows only when there's more to scroll
// that way, a click moves the visible width minus one item, and touch screens use a finger.
export function GigCarousel({ items, getKey, renderItem, itemsLabel = 'items', className = '' }) {
  const listRef = useRef(null)
  const [edges, setEdges] = useState({ canScrollPrev: false, canScrollNext: false })

  const updateEdges = useCallback(() => {
    const list = listRef.current
    if (!list) return
    const maxScrollLeft = list.scrollWidth - list.clientWidth
    // 1px of slack, because browsers can stop a fraction of a pixel short of the end
    setEdges({
      canScrollPrev: list.scrollLeft > 1,
      canScrollNext: list.scrollLeft < maxScrollLeft - 1,
    })
  }, [])

  useEffect(() => {
    updateEdges()
    window.addEventListener('resize', updateEdges)
    return () => window.removeEventListener('resize', updateEdges)
  }, [updateEdges, items])

  function onArrowClick(direction) {
    const list = listRef.current
    const itemWidth = list.firstElementChild?.getBoundingClientRect().width ?? 0
    const distance = Math.max(list.clientWidth - itemWidth, itemWidth)
    list.scrollBy({ left: direction * distance, behavior: 'smooth' })
  }

  return (
    <div className={`gig-carousel ${className}`}>
      {edges.canScrollPrev && (
        <button
          type="button"
          className="gig-carousel-arrow prev"
          aria-label={`Previous ${itemsLabel}`}
          onClick={() => onArrowClick(-1)}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
      )}
      <ul className="gig-carousel-list" ref={listRef} onScroll={updateEdges}>
        {items.map((item) => (
          <li key={getKey(item)}>{renderItem(item)}</li>
        ))}
      </ul>
      {edges.canScrollNext && (
        <button
          type="button"
          className="gig-carousel-arrow next"
          aria-label={`Next ${itemsLabel}`}
          onClick={() => onArrowClick(1)}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
