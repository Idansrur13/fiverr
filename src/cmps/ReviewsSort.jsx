const SORT_OPTIONS = [
  { value: 'relevant', label: 'Most relevant' },
  { value: 'recent', label: 'Most recent' },
]

export function ReviewsSort({ sort = 'relevant', onSortChange }) {
  return (
    <label className="reviews-sort">
      <span>Sort by</span>
      <select value={sort} onChange={(ev) => onSortChange(ev.target.value)}>
        {SORT_OPTIONS.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}
