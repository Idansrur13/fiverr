import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

// Like fiverr.com: the images sit side by side on a track that slides to the active one,
// and the thumbnails below are dimmed except the active one
export function GigGallery({ images = [] }) {
  const [activeIdx, setActiveIdx] = useState(0)
  const thumbsRef = useRef(null)

  // Keeps the active thumbnail in view when the arrows move past the visible ones
  useEffect(() => {
    const thumbs = thumbsRef.current
    const activeThumb = thumbs?.children[activeIdx]
    if (!activeThumb) return

    const thumbsRect = thumbs.getBoundingClientRect()
    const thumbRect = activeThumb.getBoundingClientRect()
    const overflowStart = thumbRect.left - thumbsRect.left
    const overflowEnd = thumbRect.right - thumbsRect.right
    if (overflowStart < 0) thumbs.scrollBy?.({ left: overflowStart, behavior: 'smooth' })
    else if (overflowEnd > 0) thumbs.scrollBy?.({ left: overflowEnd, behavior: 'smooth' })
  }, [activeIdx])

  if (!images.length) return <p>No images to display</p>

  function handlePrev() {
    setActiveIdx((prev) => (prev === 0 ? images.length - 1 : prev - 1))
  }

  function handleNext() {
    setActiveIdx((prev) => (prev === images.length - 1 ? 0 : prev + 1))
  }

  return (
    <div className="gig-gallery">
      <div className="gig-gallery-main">
        <div className="gig-gallery-viewport">
          <div
            className="gig-gallery-track"
            style={{ transform: `translateX(-${activeIdx * 100}%)` }}
          >
            {images.map((imgUrl, idx) => (
              <div key={imgUrl + idx} className="gig-gallery-slide" aria-hidden={idx !== activeIdx}>
                <img
                  src={imgUrl}
                  alt={idx === activeIdx ? `Gig preview ${idx + 1}` : ''}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                />
              </div>
            ))}
          </div>
        </div>

        {images.length > 1 && (
          <>
            <button
              type="button"
              className="carousel-arrow gig-gallery-arrow prev"
              onClick={handlePrev}
              aria-label="Previous image"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="carousel-arrow gig-gallery-arrow next"
              onClick={handleNext}
              aria-label="Next image"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}
      </div>
      <div className="gig-gallery-thumbs" ref={thumbsRef}>
        {images.map((imgUrl, idx) => (
          <button
            key={imgUrl + idx}
            type="button"
            className={idx === activeIdx ? 'active' : ''}
            aria-current={idx === activeIdx}
            onClick={() => setActiveIdx(idx)}
          >
            <img src={imgUrl} alt={`Thumbnail ${idx + 1}`} />
          </button>
        ))}
      </div>
    </div>
  )
}
