import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export function GigModal({ titleId, className = '', onClose, children }) {
  const panelRef = useRef(null)
  const closeBtnRef = useRef(null)

  useEffect(() => {
    closeBtnRef.current?.focus()

    function onKeyDown(ev) {
      if (ev.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  function onBackdropMouseDown(ev) {
    if (!panelRef.current?.contains(ev.target)) onClose()
  }

  return createPortal(
    <div className="gig-modal-backdrop" onMouseDown={onBackdropMouseDown}>
      <div
        className={['gig-modal', className].filter(Boolean).join(' ')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={panelRef}
      >
        <button
          type="button"
          className="gig-modal-close"
          aria-label="Close"
          ref={closeBtnRef}
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  )
}
