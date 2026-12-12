import { Check } from 'lucide-react'
import { formatPrice } from '../../shared/pricing.service.js'

const TIER_LABELS = {
  BASIC: 'Basic',
  STANDARD: 'Standard',
  PREMIUM: 'Premium',
}

export function ComparePackages({ packages = [], selectedIdx = 0, onSelect }) {
  if (packages.length < 2) return null

  const features = [...new Set(packages.flatMap((pkg) => pkg.features || []))]

  return (
    <section className="compare-packages" aria-labelledby="compare-packages-title">
      <h2 id="compare-packages-title">Compare packages</h2>
      <div className="compare-packages-scroll">
        <table>
          <thead>
            <tr>
              <th className="compare-packages-row-heading" scope="col">
                Package
              </th>
              {packages.map((pkg) => (
                <th key={pkg.id || pkg.tier} scope="col">
                  <span className="compare-packages-price">{formatPrice(pkg.price)}</span>
                  <span className="compare-packages-name">
                    {TIER_LABELS[pkg.tier] || pkg.title || pkg.tier}
                  </span>
                  {pkg.description && (
                    <span className="compare-packages-description">{pkg.description}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {features.map((feature) => (
              <tr key={feature}>
                <th scope="row">{feature}</th>
                {packages.map((pkg) => (
                  <td key={pkg.id || pkg.tier}>
                    {pkg.features?.includes(feature) && (
                      <Check size={18} aria-label={`${feature} included`} />
                    )}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">Revisions</th>
              {packages.map((pkg) => (
                <td key={pkg.id || pkg.tier}>{pkg.revisions ?? '—'}</td>
              ))}
            </tr>
            <tr>
              <th scope="row">Delivery Time</th>
              {packages.map((pkg) => (
                <td key={pkg.id || pkg.tier}>
                  {pkg.daysToMake != null ? `${pkg.daysToMake} days` : '—'}
                </td>
              ))}
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              {packages.map((pkg, idx) => {
                const packageName = TIER_LABELS[pkg.tier] || pkg.title || pkg.tier
                return (
                  <td key={pkg.id || pkg.tier}>
                    <span className="compare-packages-total-price">{formatPrice(pkg.price)}</span>
                    <button
                      type="button"
                      aria-label={`Select ${packageName}`}
                      aria-pressed={idx === selectedIdx}
                      onClick={() => onSelect?.(pkg.tier)}
                    >
                      Select
                    </button>
                  </td>
                )
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}
