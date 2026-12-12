import { useEffect, useRef, useState } from 'react'
import { Ellipsis, Flag } from 'lucide-react'

export function GigMoreMenu({ onReport }) {
  const [isOpen, setIsOpen] = useState(false)
  const wrapperRef = useRef(null)
  const btnRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return

    function onMouseDown(ev) {
      if (!wrapperRef.current?.contains(ev.target)) setIsOpen(false)
    }
    function onKeyDown(ev) {
      if (ev.key !== 'Escape') return
      setIsOpen(false)
      btnRef.current?.focus()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    listRef.current?.querySelector('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen])

  function onReportClick() {
    setIsOpen(false)
    onReport()
  }

  return (
    <div className="gig-more-menu" ref={wrapperRef}>
      <button
        type="button"
        className="gig-more-btn"
        ref={btnRef}
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'gig-more-list' : undefined}
        onClick={() => setIsOpen((prevIsOpen) => !prevIsOpen)}
      >
        <Ellipsis size={16} aria-hidden="true" />
      </button>
      {isOpen && (
        <ul id="gig-more-list" className="gig-more-list" role="menu" ref={listRef}>
          <li role="none">
            <button type="button" role="menuitem" onClick={onReportClick}>
              <Flag size={16} aria-hidden="true" />
              Report an issue
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}
