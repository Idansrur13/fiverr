import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Eye, Pause, Pencil, Play, Trash2 } from 'lucide-react'

export function GigActionsMenu({ gig, onSetStatus, onRemove }) {
  const [isOpen, setIsOpen] = useState(false)
  const wrapperRef = useRef(null)
  const btnRef = useRef(null)
  const listRef = useRef(null)
  const menuId = `gig-actions-${gig.id}`
  const isActive = gig.status === 'ACTIVE'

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

  function onMenuKeyDown(ev) {
    if (!['ArrowDown', 'ArrowUp'].includes(ev.key)) return
    ev.preventDefault()
    const items = [...listRef.current.querySelectorAll('[role="menuitem"]')]
    const step = ev.key === 'ArrowDown' ? 1 : -1
    const nextIdx = (items.indexOf(document.activeElement) + step + items.length) % items.length
    items[nextIdx].focus()
  }

  function runAction(action) {
    setIsOpen(false)
    action()
  }

  return (
    <div className="gig-actions-menu" ref={wrapperRef}>
      <button
        type="button"
        className="gig-actions-btn"
        ref={btnRef}
        aria-label={`Actions for ${gig.title}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((prevIsOpen) => !prevIsOpen)}
      >
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {isOpen && (
        <ul
          id={menuId}
          className="gig-actions-list"
          role="menu"
          aria-label={`Actions for ${gig.title}`}
          ref={listRef}
          onKeyDown={onMenuKeyDown}
        >
          <li role="none">
            <Link role="menuitem" to={`/gig/${gig.id}`}>
              <Eye size={16} aria-hidden="true" />
              Preview
            </Link>
          </li>
          <li role="none">
            <Link role="menuitem" to={`/seller/gigs/${gig.id}/edit`}>
              <Pencil size={16} aria-hidden="true" />
              Edit
            </Link>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              onClick={() => runAction(() => onSetStatus(gig, isActive ? 'PAUSED' : 'ACTIVE'))}
            >
              {isActive ? (
                <Pause size={16} aria-hidden="true" />
              ) : (
                <Play size={16} aria-hidden="true" />
              )}
              {isActive ? 'Pause' : 'Activate'}
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className="delete-item"
              onClick={() => runAction(() => onRemove(gig))}
            >
              <Trash2 size={16} aria-hidden="true" />
              Delete
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}
