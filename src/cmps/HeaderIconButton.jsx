import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

// One icon of the logged in header row, like fiverr.com: an icon with a tooltip, an optional
// count (shown above 0, "9+" above 9), and either a link (`to`) or a panel that opens under it
// (`children`). The panel closes on Escape or an outside click, and the focus goes back.
// `children` can be a function that gets `close`, for a panel that closes itself (a link in it).
export function HeaderIconButton({ icon, label, badge = 0, to, children }) {
  const IconCmp = icon
  const [isOpen, setIsOpen] = useState(false)
  const wrapperRef = useRef(null)
  const buttonRef = useRef(null)
  const panelId = useId()

  useEffect(() => {
    if (!isOpen) return

    function onMouseDown(ev) {
      if (!wrapperRef.current?.contains(ev.target)) setIsOpen(false)
    }
    function onKeyDown(ev) {
      if (ev.key !== 'Escape') return
      setIsOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen])

  const content = (
    <>
      <IconCmp size={20} aria-hidden="true" />
      {badge > 0 && (
        <span className="header-icon-badge" aria-hidden="true">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </>
  )
  // The count is part of the name, so a screen reader hears "Messages, 3 new"
  const accessibleName = badge > 0 ? `${label}, ${badge} new` : label

  return (
    <div className="header-icon" ref={wrapperRef}>
      {to ? (
        <Link to={to} className="header-icon-btn" aria-label={accessibleName} data-tooltip={label}>
          {content}
        </Link>
      ) : (
        <button
          type="button"
          className="header-icon-btn"
          ref={buttonRef}
          aria-label={accessibleName}
          aria-expanded={isOpen}
          aria-controls={panelId}
          data-tooltip={label}
          onClick={() => setIsOpen((prevIsOpen) => !prevIsOpen)}
        >
          {content}
        </button>
      )}
      {!to && isOpen && (
        <div className="header-icon-panel" id={panelId} role="dialog" aria-label={label}>
          {typeof children === 'function' ? children({ close: () => setIsOpen(false) }) : children}
        </div>
      )}
    </div>
  )
}
