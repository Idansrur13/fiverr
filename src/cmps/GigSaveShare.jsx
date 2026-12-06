import { useRef, useState } from 'react'
import { WishlistButton } from './WishlistButton'
import { ShareGigModal } from './ShareGigModal'

export function GigSaveShare({ gig }) {
  const [isShareOpen, setIsShareOpen] = useState(false)
  const shareBtnRef = useRef(null)

  function closeShare() {
    setIsShareOpen(false)
    shareBtnRef.current?.focus()
  }

  return (
    <div className="gig-save-share">
      <WishlistButton gigId={gig.id} className="gig-save-btn" />
      <button
        type="button"
        className="gig-share-btn"
        ref={shareBtnRef}
        aria-label="Share this Gig"
        aria-haspopup="dialog"
        aria-expanded={isShareOpen}
        onClick={() => setIsShareOpen(true)}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5" />
          <path d="M9 15c0-4.5 3-8 7.5-8H20" />
          <path d="m17 4 3 3-3 3" />
        </svg>
      </button>
      {isShareOpen && <ShareGigModal gig={gig} onClose={closeShare} />}
    </div>
  )
}
