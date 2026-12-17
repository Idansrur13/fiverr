import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { calcOrderTotal, formatPrice, MAX_ORDER_QUANTITY } from '../../shared/pricing.service'

export function OrderOptionsDrawer({ gig, pkg, onClose, onContinue, openerRef }) {
  const [quantity, setQuantity] = useState(1)
  const [selectedExtraIds, setSelectedExtraIds] = useState([])
  const closeButtonRef = useRef(null)
  const extras = gig?.extras || []
  const selectedExtras = extras.filter((extra) => selectedExtraIds.includes(extra.id))
  const activeItem = pkg || gig
  const totals = calcOrderTotal(activeItem, quantity, selectedExtras)

  useEffect(() => {
    const openerEl = openerRef?.current
    closeButtonRef.current?.focus()
    return () => openerEl?.focus()
  }, [openerRef])

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [])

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
      current.includes(extraId) ? current.filter((id) => id !== extraId) : [...current, extraId],
    )
  }

  if (!activeItem) return null

  return createPortal(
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
          <h2 id="order-options-title">Order options</h2>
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
            <div className="order-options-package-heading">
              <h3>{pkg?.title || pkg?.tier || 'Gig'}</h3>
              <strong>{formatPrice(activeItem.price, { withCents: true })}</strong>
            </div>
            <p className="order-options-package-description">{pkg?.description || gig?.title}</p>

            <div className="order-options-quantity">
              <h3>Gig Quantity</h3>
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
                  disabled={quantity >= MAX_ORDER_QUANTITY}
                  onClick={() =>
                    setQuantity((current) => Math.min(MAX_ORDER_QUANTITY, current + 1))
                  }
                >
                  +
                </button>
              </div>
            </div>
          </section>

          <section className="order-options-extras">
            <div className="order-options-extras-heading">
              <h3>Upgrade your order with extras</h3>
              <p>Prices are before taxes and service fees.</p>
            </div>
            {extras.length > 0 ? (
              <ul>
                {extras.map((extra) => (
                  <li key={extra.id}>
                    <label>
                      <span className="order-options-extra-body">
                        <span className="order-options-extra-title-row">
                          <strong>{extra.title}</strong>
                          {extra.extraDays > 0 && (
                            <small>
                              (+{extra.extraDays} {extra.extraDays === 1 ? 'day' : 'days'})
                            </small>
                          )}
                        </span>
                        {extra.description && <span>{extra.description}</span>}
                        <strong className="order-options-extra-price">
                          {formatPrice(extra.price, { withCents: true })}
                        </strong>
                      </span>
                      <input
                        type="checkbox"
                        checked={selectedExtraIds.includes(extra.id)}
                        onChange={() => toggleExtra(extra.id)}
                      />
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
            onClick={() => onContinue({ quantity, extraIds: selectedExtraIds, totals })}
          >
            Continue ({formatPrice(totals.price, { withCents: true })})
          </button>
          <p>You won&apos;t be charged yet</p>
        </footer>
      </section>
    </div>,
    document.body,
  )
}
