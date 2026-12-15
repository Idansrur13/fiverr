// The suggestions list under the search box (#149): the typed part of each one is bold.
// Options are chosen with a mouse down (before the input's blur closes the list).
export function SearchSuggestions({ id, suggestions, txt, activeIdx, onSelect }) {
  return (
    <ul className="search-suggestions" id={id} role="listbox" aria-label="Suggestions">
      {suggestions.map((suggestion, idx) => (
        <li
          key={suggestion}
          id={`${id}-${idx}`}
          role="option"
          aria-selected={idx === activeIdx}
          className={idx === activeIdx ? 'active' : ''}
          onMouseDown={(ev) => {
            // Keep the focus in the input, so the list doesn't close before the click
            ev.preventDefault()
            onSelect(suggestion)
          }}
        >
          <HighlightedText text={suggestion} part={txt} />
        </li>
      ))}
    </ul>
  )
}

function HighlightedText({ text, part }) {
  const start = text.toLowerCase().indexOf(part.trim().toLowerCase())
  if (!part.trim() || start === -1) return text
  const end = start + part.trim().length
  return (
    <>
      {text.slice(0, start)}
      <b>{text.slice(start, end)}</b>
      {text.slice(end)}
    </>
  )
}
