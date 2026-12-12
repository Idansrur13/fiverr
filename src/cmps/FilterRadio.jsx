// One styled radio (or checkbox) for the filter panels, like fiverr.com: a 22px circle
// (a square for a checkbox), a bold label and an optional grey hint next to it
export function FilterRadio({ type = 'radio', name, value, label, hint, checked, onChange }) {
  return (
    <label className="filter-radio">
      <input type={type} name={name} value={value} checked={checked} onChange={onChange} />
      <span className="filter-radio-label">{label}</span>
      {/* The space keeps the accessible name readable: "Value Under $60" */}
      {hint && ' '}
      {hint && <span className="filter-radio-hint">{hint}</span>}
    </label>
  )
}
