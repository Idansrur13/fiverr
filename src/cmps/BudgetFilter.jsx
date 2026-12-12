import { useState } from 'react'
import { FilterRadio } from './FilterRadio'
import { formatPrice } from '../../shared/pricing.service.js'

// Like fiverr.com: three ranges from the results (priceRanges, see gigService.getPriceRanges)
// and a Custom "Up to". Every choice is saved as minPrice / maxPrice, which are in the URL.
export function BudgetFilter({ filterBy, priceRanges, onSetFilter, onClose }) {
  const options = getBudgetOptions(priceRanges)
  const [choiceId, setChoiceId] = useState(() => getChoiceId(filterBy, options))
  const [upTo, setUpTo] = useState(choiceId === 'custom' ? filterBy.maxPrice : '')
  const isCustom = choiceId === 'custom'
  const isUpToInvalid = isCustom && !(+upTo > 0)

  function onApply(ev) {
    ev.preventDefault()
    if (isUpToInvalid) return
    const option = options.find(({ id }) => id === choiceId)
    if (isCustom) onSetFilter({ minPrice: '', maxPrice: String(+upTo) })
    else if (option) onSetFilter({ minPrice: option.minPrice, maxPrice: option.maxPrice })
    onClose()
  }

  function onClear() {
    onSetFilter({ minPrice: '', maxPrice: '' })
    onClose()
  }

  return (
    <form className="filter-panel-form" onSubmit={onApply}>
      <fieldset className="filter-panel-options" aria-label="Budget">
        {options.map(({ id, label, hint }) => (
          <FilterRadio
            key={id}
            name="budget"
            value={id}
            label={label}
            hint={hint}
            checked={choiceId === id}
            onChange={() => setChoiceId(id)}
          />
        ))}
        <FilterRadio
          name="budget"
          value="custom"
          label="Custom"
          checked={isCustom}
          onChange={() => setChoiceId('custom')}
        />
        {isCustom && (
          <div className="budget-filter-up-to">
            <label htmlFor="budget-up-to">Up to</label>
            <span className="budget-filter-input">
              <input
                id="budget-up-to"
                type="number"
                min="1"
                placeholder="Enter budget"
                value={upTo}
                onChange={(ev) => setUpTo(ev.target.value)}
              />
              <span aria-hidden="true">$</span>
            </span>
          </div>
        )}
      </fieldset>
      <div className="filter-panel-actions">
        <button type="button" className="filter-panel-clear" onClick={onClear}>
          Clear all
        </button>
        <button type="submit" className="filter-panel-apply" disabled={!choiceId || isUpToInvalid}>
          Apply
        </button>
      </div>
    </form>
  )
}

// Each price belongs to one range only, because the filter includes both ends
// (min <= price <= max): Value ends a cent below Mid-range, and Mid-range a cent below
// High-end.
function getBudgetOptions(priceRanges) {
  if (!priceRanges) return []
  const { lowMax, highMin } = priceRanges
  return [
    {
      id: 'value',
      label: 'Value',
      hint: `Under ${formatPrice(lowMax)}`,
      minPrice: '',
      maxPrice: getCentBelow(lowMax),
    },
    {
      id: 'mid-range',
      label: 'Mid-range',
      hint: `${formatPrice(lowMax)}-${formatPrice(highMin - 1)}`,
      minPrice: `${lowMax}`,
      maxPrice: getCentBelow(highMin),
    },
    {
      id: 'high-end',
      label: 'High-end',
      hint: `${formatPrice(highMin)} & Above`,
      minPrice: `${highMin}`,
      maxPrice: '',
    },
  ]
}

function getCentBelow(price) {
  return String((Math.round(price * 100) - 1) / 100)
}

// Which radio matches the budget in the URL: a range, Custom (only a max), or none
function getChoiceId({ minPrice, maxPrice }, options) {
  if (!minPrice && !maxPrice) return ''
  const option = options.find((opt) => opt.minPrice === minPrice && opt.maxPrice === maxPrice)
  if (option) return option.id
  return maxPrice ? 'custom' : ''
}
