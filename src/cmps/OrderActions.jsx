import { useState } from 'react'
import { getNextStatuses } from '../services/order.service'

const ACTIONS = {
  IN_PROGRESS: { label: 'Approve', isPrimary: true },
  DELIVERED: { label: 'Deliver', isPrimary: true },
  COMPLETED: { label: 'Complete', isPrimary: true },
  CANCELLED: { label: 'Reject', isPrimary: false },
}

// The seller's actions on one order, in the orders table and on the order page (#243).
// The actions come from the shared status rules, so a button shows only for an allowed move.
export function OrderActions({ order, onUpdateStatus, className = '' }) {
  const [isUpdating, setIsUpdating] = useState(false)
  const [isConfirmingReject, setIsConfirmingReject] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const nextStatuses = getNextStatuses(order.status).filter((status) => ACTIONS[status])

  if (!nextStatuses.length) return null

  async function updateStatus(status) {
    setErrorMsg('')
    setIsUpdating(true)
    try {
      await onUpdateStatus(order.id, status)
      setIsConfirmingReject(false)
    } catch {
      setErrorMsg('Could not update the order. Please try again.')
    } finally {
      setIsUpdating(false)
    }
  }

  function onAction(status) {
    if (status === 'CANCELLED') {
      setErrorMsg('')
      setIsConfirmingReject(true)
      return
    }
    updateStatus(status)
  }

  return (
    <div className={`order-actions ${className}`.trim()}>
      {isConfirmingReject ? (
        <div className="order-actions-confirm" role="group" aria-label="Confirm reject">
          <p className="order-actions-question">Reject this order?</p>
          <div className="order-actions-buttons">
            <button
              type="button"
              className="order-action-btn is-danger"
              disabled={isUpdating}
              onClick={() => updateStatus('CANCELLED')}
            >
              Yes, reject
            </button>
            <button
              type="button"
              className="order-action-btn is-secondary"
              disabled={isUpdating}
              onClick={() => setIsConfirmingReject(false)}
            >
              Keep order
            </button>
          </div>
        </div>
      ) : (
        <div className="order-actions-buttons">
          {nextStatuses.map((status) => {
            const { label, isPrimary } = ACTIONS[status]
            return (
              <button
                key={status}
                type="button"
                className={`order-action-btn ${isPrimary ? 'is-primary' : 'is-secondary'}`}
                disabled={isUpdating}
                aria-busy={isUpdating || undefined}
                onClick={() => onAction(status)}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}
      {errorMsg && (
        <p className="order-actions-error" role="alert">
          {errorMsg}
        </p>
      )}
    </div>
  )
}
