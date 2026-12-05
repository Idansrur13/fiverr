import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { setFilterBy } from '../store/gig.actions'

// txt narrows each card inside its category, so two cards never show the same list.
// Every txt matches at least one title in src/data/gigs.json.
const POPULAR_SERVICES = [
  {
    name: 'Website Development',
    category: 'programming-tech',
    txt: 'website',
    imgSeed: 'website-development',
  },
  { name: 'Logo Design', category: 'graphics-design', txt: 'logo', imgSeed: 'logo-design' },
  { name: 'SEO', category: 'digital-marketing', txt: 'seo', imgSeed: 'seo' },
  { name: 'Video Editing', category: 'video-animation', txt: 'edit', imgSeed: 'video-editing' },
  {
    name: 'Social Media Marketing',
    category: 'digital-marketing',
    txt: 'instagram',
    imgSeed: 'social-media',
  },
  { name: 'Voice Over', category: 'music-audio', txt: 'voice over', imgSeed: 'voice-over' },
  { name: 'Translation', category: 'writing-translation', txt: 'translat', imgSeed: 'translation' },
]

export function PopularServices() {
  const navigate = useNavigate()
  const listRef = useRef(null)
  // Like fiverr.com there's no loop: each arrow shows only when there's more to scroll that way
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
  }, [updateEdges])

  function onServiceClick({ category, txt }) {
    setFilterBy({ category, txt })
    // The filter goes in the URL, which is what Explore reads (#28)
    navigate(`/explore?${new URLSearchParams({ txt, category })}`)
  }

  // One click moves the visible width minus one card, so the last visible card becomes the first
  function onArrowClick(direction) {
    const list = listRef.current
    const cardWidth = list.firstElementChild?.getBoundingClientRect().width ?? 0
    const distance = Math.max(list.clientWidth - cardWidth, cardWidth)
    list.scrollBy({ left: direction * distance, behavior: 'smooth' })
  }

  return (
    <section className="popular-services">
      <h2>Popular services</h2>
      <div className="popular-services-carousel">
        {edges.canScrollPrev && (
          <button
            type="button"
            className="popular-services-arrow prev"
            aria-label="Previous services"
            onClick={() => onArrowClick(-1)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
        )}
        <ul className="popular-services-list" ref={listRef} onScroll={updateEdges}>
          {POPULAR_SERVICES.map((service) => (
            <li key={service.name}>
              <button
                type="button"
                className="popular-service"
                onClick={() => onServiceClick(service)}
              >
                <span className="popular-service-name">{service.name}</span>
                <img
                  className="popular-service-img"
                  src={`https://picsum.photos/seed/${service.imgSeed}/400/300`}
                  alt=""
                />
              </button>
            </li>
          ))}
        </ul>
        {edges.canScrollNext && (
          <button
            type="button"
            className="popular-services-arrow next"
            aria-label="Next services"
            onClick={() => onArrowClick(1)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  )
}
