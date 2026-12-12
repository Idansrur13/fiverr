import { useState } from 'react'
import { FilterRadio } from './FilterRadio'
import { utilService } from '../services/util.service'

// Like fiverr.com's "Seller details" panel (#144): the seller's level, the languages they
// speak and the country they live in. Each is saved in the URL as a comma separated list.
const SELLER_LEVELS = [
  { value: 'TOP_RATED', label: 'Top Rated Seller' },
  { value: 'LEVEL_2', label: 'Level 2' },
  { value: 'LEVEL_1', label: 'Level 1' },
  { value: 'NEW', label: 'New Seller' },
]
// How many languages / countries show before "+ N more"
const SHOWN_OPTIONS = 5

export function SellerDetailsFilter({ filterBy, filterOptions, onSetFilter, onClose }) {
  const [choices, setChoices] = useState(() => ({
    level: utilService.splitList(filterBy.level),
    language: utilService.splitList(filterBy.language),
    country: utilService.splitList(filterBy.country),
  }))
  const { languages = [], countries = [] } = filterOptions ?? {}

  function onToggle(key, value) {
    setChoices((prevChoices) => {
      const values = prevChoices[key]
      const nextValues = values.includes(value)
        ? values.filter((item) => item !== value)
        : [...values, value]
      return { ...prevChoices, [key]: nextValues }
    })
  }

  function onApply(ev) {
    ev.preventDefault()
    onSetFilter({
      level: choices.level.join(','),
      language: choices.language.join(','),
      country: choices.country.join(','),
    })
    onClose()
  }

  function onClear() {
    onSetFilter({ level: '', language: '', country: '' })
    onClose()
  }

  return (
    <form className="filter-panel-form seller-details-filter" onSubmit={onApply}>
      <fieldset className="filter-panel-options">
        <legend>Seller level</legend>
        {SELLER_LEVELS.map(({ value, label }) => (
          <FilterRadio
            key={value}
            type="checkbox"
            name="level"
            value={value}
            label={label}
            checked={choices.level.includes(value)}
            onChange={() => onToggle('level', value)}
          />
        ))}
      </fieldset>
      <OptionsList
        legend="Seller speaks"
        name="language"
        options={languages}
        chosen={choices.language}
        onToggle={(value) => onToggle('language', value)}
      />
      <OptionsList
        legend="Seller lives in"
        name="country"
        options={countries}
        chosen={choices.country}
        onToggle={(value) => onToggle('country', value)}
      />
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

// A list of checkboxes with the gig count next to each; the first 5, then "+ N more"
function OptionsList({ legend, name, options, chosen, onToggle }) {
  const [isExpanded, setIsExpanded] = useState(false)
  if (!options.length) return null

  // A chosen option always shows, even past the first 5
  const shownOptions = isExpanded
    ? options
    : options.filter((option, idx) => idx < SHOWN_OPTIONS || chosen.includes(option.value))
  const hiddenCount = options.length - shownOptions.length

  return (
    <fieldset className="filter-panel-options">
      <legend>{legend}</legend>
      {shownOptions.map(({ value, count }) => (
        <FilterRadio
          key={value}
          type="checkbox"
          name={name}
          value={value}
          label={value}
          hint={`(${count})`}
          checked={chosen.includes(value)}
          onChange={() => onToggle(value)}
        />
      ))}
      {hiddenCount > 0 && (
        <button type="button" className="filter-panel-more" onClick={() => setIsExpanded(true)}>
          + {hiddenCount} more
        </button>
      )}
    </fieldset>
  )
}
