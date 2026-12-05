import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { calcOrderTotal } from '../../shared/pricing.service'

export function OrderOptionsDrawer({ gig, pkg, onClose, onContinue, openerRef }) {
  const [quantity, setQuantity] = useState(1)
  const [selectedExtraIds, setSelectedExtraIds] = useState([])
  const closeButtonRef = useRef(null)
  const extras = gig.extras || []
  const selectedExtras = extras.filter((extra) => selectedExtraIds.includes(extra.id))
  const totals = calcOrderTotal(pkg || gig, quantity, selectedExtras)

  useEffect(() => {
    closeButtonRef.current?.focus()
    return () => openerRef?.current?.focus()
  }, [openerRef])

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }

    if (event.key !== 'Tab') return
    const focusable = event.currentTarget.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
    )
    const first = focusable[0]
    const last = focusable[focusable.length - 1]

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  function toggleExtra(extraId) {
    setSelectedExtraIds((current) =>
      current.includes(extraId)
        ? current.filter((id) => id !== extraId)
        : [...current, extraId],
    )
  }

  return (
    <div className="order-options-backdrop" onClick={onClose}>
      <section
        className="order-options-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-options-title"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <header className="order-options-header">
          <h2 id="order-options-title">Customize your order</h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="order-options-close"
            aria-label="Close order options"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>

        <div className="order-options-content">
          <section className="order-options-package" aria-label="Selected package">
            <h3>{pkg?.title || pkg?.tier || 'Gig'}</h3>
            <p>
              <strong>${Number((pkg || gig).price).toFixed(2)}</strong>
              <span>{(pkg || gig).daysToMake}-day delivery</span>
            </p>
            {pkg?.features?.length > 0 && (
              <ul>
                {pkg.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            )}
          </section>

          <div className="order-options-quantity">
            <div>
              <h3>Gig Quantity</h3>
              <p>Choose how many you need</p>
            </div>
            <div className="order-options-quantity-controls">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
              >
                −
              </button>
              <output aria-label="Gig quantity">{quantity}</output>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((current) => current + 1)}
              >
                +
              </button>
            </div>
          </div>

          <section className="order-options-extras">
            <div className="order-options-extras-heading">
              <div>
                <h3>Upgrade your order with extras</h3>
                <p>Prices are before taxes and service fees</p>
              </div>
            </div>
            {extras.length > 0 ? (
              <ul>
                {extras.map((extra) => (
                  <li key={extra.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={selectedExtraIds.includes(extra.id)}
                        onChange={() => toggleExtra(extra.id)}
                      />
                      <span className="order-options-extra-description">
                        <strong>{extra.title}</strong>
                        <span>{extra.description}</span>
                        <small>
                          +{extra.extraDays} {extra.extraDays === 1 ? 'day' : 'days'}
                        </small>
                      </span>
                      <strong className="order-options-extra-price">
                        +${Number(extra.price).toFixed(2)}
                      </strong>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No extras available for this gig.</p>
            )}
          </section>
        </div>

        <footer className="order-options-footer">
          <button
            type="button"
            className="order-options-continue"
            onClick={() => onContinue({ quantity, extraIds: selectedExtraIds })}
          >
            Continue (${totals.price.toFixed(2)})
          </button>
          <p>You won&apos;t be charged yet</p>
        </footer>
      </section>
    </div>
  )
}
