import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'

const SORT_OPTIONS = [
  // Relevance is the default, so it's sent as '' and never written to the URL
  { value: '', label: 'Relevance' },
  { value: 'best-selling', label: 'Best selling' },
  { value: 'newest', label: 'Newest arrivals' },
]

// Like fiverr.com: a text button that opens a list. It closes on a choice, an outside click
// or Escape, and the focus goes back to the button (the same rules as the filter panels).
export function SortBy({ filterBy, onSetFilter }) {
  const [isOpen, setIsOpen] = useState(false)
  const sortRef = useRef(null)
  const buttonRef = useRef(null)
  const optionRefs = useRef([])
  const selectedIdx = Math.max(
    SORT_OPTIONS.findIndex(({ value }) => value === (filterBy.sortBy || '')),
    0,
  )

  useEffect(() => {
    if (!isOpen) return
    optionRefs.current[selectedIdx]?.focus()

    function onMouseDown(ev) {
      if (!sortRef.current?.contains(ev.target)) setIsOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [isOpen, selectedIdx])

  function close() {
    setIsOpen(false)
    buttonRef.current?.focus()
  }

  function onSelect(value) {
    if (value !== (filterBy.sortBy || '')) onSetFilter({ sortBy: value })
    close()
  }

  function onOptionKeyDown(ev, idx) {
    const keys = {
      ArrowDown: () => optionRefs.current[(idx + 1) % SORT_OPTIONS.length]?.focus(),
      ArrowUp: () =>
        optionRefs.current[(idx - 1 + SORT_OPTIONS.length) % SORT_OPTIONS.length]?.focus(),
      Enter: () => onSelect(SORT_OPTIONS[idx].value),
      ' ': () => onSelect(SORT_OPTIONS[idx].value),
      Escape: close,
      Tab: () => setIsOpen(false),
    }
    if (!keys[ev.key]) return
    if (ev.key !== 'Tab') ev.preventDefault()
    keys[ev.key]()
  }

  return (
    <div className="sort-by" ref={sortRef}>
      <span id="sort-by-label">Sort by:</span>
      <button
        type="button"
        className="sort-by-btn"
        ref={buttonRef}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prevIsOpen) => !prevIsOpen)}
      >
        {SORT_OPTIONS[selectedIdx].label}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {isOpen && (
        <ul className="sort-by-list" role="listbox" aria-labelledby="sort-by-label">
          {SORT_OPTIONS.map(({ value, label }, idx) => (
            <li
              key={label}
              ref={(el) => (optionRefs.current[idx] = el)}
              role="option"
              tabIndex={-1}
              aria-selected={idx === selectedIdx}
              className={idx === selectedIdx ? 'selected' : ''}
              onClick={() => onSelect(value)}
              onKeyDown={(ev) => onOptionKeyDown(ev, idx)}
            >
              {label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
