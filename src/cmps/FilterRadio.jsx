// One styled radio for the filter panels (Budget, Delivery time), like fiverr.com:
// a 22px circle, a bold label and an optional grey hint next to it
export function FilterRadio({ name, value, label, hint, checked, onChange }) {
  return (
    <label className="filter-radio">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} />
      <span className="filter-radio-label">{label}</span>
      {/* The space keeps the accessible name readable: "Value Under $60" */}
      {hint && ' '}
      {hint && <span className="filter-radio-hint">{hint}</span>}
    </label>
  )
}
