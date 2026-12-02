import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { FEATURES_MAX_COUNT, gigService } from '../services/gig.service'

const TIER_LABELS = { BASIC: 'Basic', STANDARD: 'Standard', PREMIUM: 'Premium' }

export function PackagesEditor({ packages, onChange, showAllErrors = false }) {
  const [touchedFields, setTouchedFields] = useState([])
  const [featureDrafts, setFeatureDrafts] = useState({})

  function updatePackage(tier, changes) {
    onChange(packages.map((pkg) => (pkg.tier === tier ? { ...pkg, ...changes } : pkg)))
  }

  function markTouched(tier, field) {
    const key = `${tier}.${field}`
    setTouchedFields((prevFields) => (prevFields.includes(key) ? prevFields : [...prevFields, key]))
  }

  function addFeature(pkg) {
    const feature = (featureDrafts[pkg.tier] ?? '').trim()
    if (!feature || pkg.features.includes(feature)) return
    updatePackage(pkg.tier, { features: [...pkg.features, feature] })
    setFeatureDrafts((prevDrafts) => ({ ...prevDrafts, [pkg.tier]: '' }))
  }

  function removeFeature(pkg, featureToRemove) {
    updatePackage(pkg.tier, {
      features: pkg.features.filter((feature) => feature !== featureToRemove),
    })
  }

  return (
    <div className="packages-editor">
      {packages.map((pkg) => {
        const tierLabel = TIER_LABELS[pkg.tier]
        const errors = gigService.validatePackage(pkg)
        const isShown = (field) => showAllErrors || touchedFields.includes(`${pkg.tier}.${field}`)

        function getFieldProps(field) {
          return {
            id: `package-${pkg.tier.toLowerCase()}-${field}`,
            value: pkg[field],
            error: isShown(field) ? errors[field] : '',
            onChange: ({ target }) => updatePackage(pkg.tier, { [field]: target.value }),
            onBlur: () => markTouched(pkg.tier, field),
          }
        }

        return (
          <fieldset key={pkg.tier} className="package-editor">
            <legend>{tierLabel}</legend>
            <PackageField
              label="Name"
              placeholder="Name your package"
              {...getFieldProps('title')}
            />
            <PackageField
              as="textarea"
              rows="3"
              label="Description"
              placeholder="Describe the details of your offering"
              {...getFieldProps('description')}
            />
            <PackageField
              label="Price ($)"
              type="number"
              min="1"
              step="any"
              {...getFieldProps('price')}
            />
            <PackageField
              label="Delivery days"
              type="number"
              min="1"
              max="90"
              step="1"
              {...getFieldProps('daysToMake')}
            />
            <PackageField
              label="Revisions"
              type="number"
              min="0"
              step="1"
              {...getFieldProps('revisions')}
            />

            <div className="package-features">
              <p className="package-features-title">Features</p>
              {!!pkg.features.length && (
                <ul>
                  {pkg.features.map((feature) => (
                    <li key={feature}>
                      <span>{feature}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${feature} from ${tierLabel}`}
                        onClick={() => removeFeature(pkg, feature)}
                      >
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {pkg.features.length < FEATURES_MAX_COUNT && (
                <div className="package-feature-add">
                  <input
                    aria-label={`New feature for ${tierLabel}`}
                    placeholder="Add a feature"
                    value={featureDrafts[pkg.tier] ?? ''}
                    onChange={({ target }) =>
                      setFeatureDrafts((prevDrafts) => ({
                        ...prevDrafts,
                        [pkg.tier]: target.value,
                      }))
                    }
                    onKeyDown={(ev) => {
                      if (ev.key !== 'Enter') return
                      ev.preventDefault()
                      addFeature(pkg)
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`Add feature to ${tierLabel}`}
                    onClick={() => addFeature(pkg)}
                  >
                    <Plus size={16} />
                  </button>
                </div>
              )}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}

function PackageField({ id, label, error, as = 'input', ...inputProps }) {
  const Input = as
  return (
    <div className="package-field">
      <label htmlFor={id}>{label}</label>
      <Input id={id} aria-invalid={!!error} aria-describedby={`${id}-error`} {...inputProps} />
      <p id={`${id}-error`} className="field-error">
        {error}
      </p>
    </div>
  )
}
