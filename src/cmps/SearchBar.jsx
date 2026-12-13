import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Search } from 'lucide-react'
import { SearchSuggestions } from './SearchSuggestions'
import { setFilterBy } from '../store/gig.actions'
import { gigService } from '../services/gig.service'
import { utilService } from '../services/util.service'

const SUGGEST_DELAY = 250
const MIN_SUGGEST_LENGTH = 2

// `initialTxt` starts the field with another text than the current search (the hero's quick
// searches), and `autoFocus` puts the cursor there so Enter searches it
export function SearchBar({
  placeholder = 'What service are you looking for today?',
  initialTxt,
  autoFocus = false,
}) {
  const filterTxt = useSelector((storeState) => storeState.gigModule.filterBy.txt)
  const [txt, setTxt] = useState(initialTxt ?? filterTxt)
  // Suggestions only after the user types (not for the text the page opened with)
  const [hasTyped, setHasTyped] = useState(false)
  // The answer remembers which text it's for, so an answer for older text is never shown
  const [answer, setAnswer] = useState({ query: '', suggestions: [] })
  const [isOpen, setIsOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(-1)
  const lastRequestId = useRef(0)
  const listId = useId()
  const navigate = useNavigate()

  const query = txt.trim()
  const suggestions = answer.query === query ? answer.suggestions : []
  const isListShown = isOpen && suggestions.length > 0

  // The request goes out 250ms after typing stops; only the latest one may answer
  useEffect(() => {
    if (!hasTyped || query.length < MIN_SUGGEST_LENGTH) return
    const requestId = ++lastRequestId.current
    const timer = setTimeout(() => {
      gigService
        .getSuggestions(query)
        .then((list) => {
          if (requestId !== lastRequestId.current) return
          setAnswer({ query, suggestions: list })
          setActiveIdx(-1)
        })
        .catch(() => {
          if (requestId === lastRequestId.current) setAnswer({ query, suggestions: [] })
        })
    }, SUGGEST_DELAY)
    return () => clearTimeout(timer)
  }, [query, hasTyped])

  function search(searchTxt) {
    setIsOpen(false)
    setFilterBy({ txt: searchTxt.trim(), category: '' })
    navigate(utilService.getExploreUrl({ txt: searchTxt }))
  }

  function onSubmit(ev) {
    ev.preventDefault()
    search(isListShown && activeIdx >= 0 ? suggestions[activeIdx] : txt)
  }

  function onChange(ev) {
    setTxt(ev.target.value)
    setHasTyped(true)
    setIsOpen(true)
  }

  function onKeyDown(ev) {
    if (ev.key === 'Escape') {
      // Escape closes the list (and doesn't clear the field, as a search input would)
      if (isListShown) ev.preventDefault()
      setIsOpen(false)
      setActiveIdx(-1)
      return
    }
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return
    if (!suggestions.length) return
    ev.preventDefault()
    setIsOpen(true)
    const step = ev.key === 'ArrowDown' ? 1 : -1
    setActiveIdx((idx) => (idx + step + suggestions.length) % suggestions.length)
  }

  return (
    <form className="search-bar" role="search" onSubmit={onSubmit}>
      <input
        type="search"
        role="combobox"
        aria-label="Search services"
        aria-autocomplete="list"
        aria-expanded={isListShown}
        aria-controls={listId}
        aria-activedescendant={isListShown && activeIdx >= 0 ? `${listId}-${activeIdx}` : undefined}
        placeholder={placeholder}
        autoComplete="off"
        autoFocus={autoFocus}
        value={txt}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
      />
      <button type="submit" aria-label="Search">
        <Search size={18} />
      </button>
      {isListShown && (
        <SearchSuggestions
          id={listId}
          suggestions={suggestions}
          txt={query}
          activeIdx={activeIdx}
          onSelect={search}
        />
      )}
    </form>
  )
}
