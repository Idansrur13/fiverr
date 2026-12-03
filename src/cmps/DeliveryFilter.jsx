import { useState } from 'react'
import { FilterRadio } from './FilterRadio'

const DELIVERY_OPTIONS = [
  { label: 'Express 24H', value: '1' },
  { label: 'Up to 3 days', value: '3' },
  { label: 'Up to 7 days', value: '7' },
  { label: 'Anytime', value: '' },
]

export function DeliveryFilter({ filterBy, onSetFilter, onClose }) {
  const [daysToMake, setDaysToMake] = useState(String(filterBy.daysToMake))

  function onApply(ev) {
    ev.preventDefault()
    onSetFilter({ daysToMake })
    onClose()
  }

  function onClear() {
    onSetFilter({ daysToMake: '' })
    onClose()
  }

  return (
    <form className="filter-panel-form" onSubmit={onApply}>
      <fieldset className="filter-panel-options" aria-label="Delivery time">
        {DELIVERY_OPTIONS.map(({ label, value }) => (
          <FilterRadio
            key={label}
            name="daysToMake"
            value={value}
            label={label}
            checked={daysToMake === value}
            onChange={() => setDaysToMake(value)}
          />
        ))}
      </fieldset>
      <div className="filter-panel-actions">
        <button type="button" className="filter-panel-clear" onClick={onClear}>
          Clear all
        </button>
        <button type="submit" className="filter-panel-apply">
          Apply
        </button>
      </div>
    </form>
  )
}
