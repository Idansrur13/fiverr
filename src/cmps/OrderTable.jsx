import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getNextStatuses } from '../services/order.service'
import { isLateOrder } from '../../shared/order-status.js'
import { formatPrice } from '../../shared/pricing.service.js'
import { OrderStatusBadge } from './OrderStatusBadge'

const ACTION_LABELS = {
  IN_PROGRESS: 'Approve',
  CANCELLED: 'Reject',
  DELIVERED: 'Deliver',
  COMPLETED: 'Complete',
}

function formatOrderDate(dateValue) {
  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date)
}

export function OrderTable({ orders, onUpdateStatus, viewer = 'seller' }) {
  const [updatingOrderId, setUpdatingOrderId] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')
  const isSeller = viewer === 'seller'
  const partyLabel = isSeller ? 'Buyer' : 'Seller'

  async function handleUpdateStatus(orderId, status) {
    setErrorMsg('')
    setUpdatingOrderId(orderId)
    try {
      await onUpdateStatus(orderId, status)
    } catch {
      setErrorMsg('Could not update the order status. Please try again.')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  return (
    <>
      {errorMsg && (
        <p className="order-table-error" role="alert">
          {errorMsg}
        </p>
      )}
      <div className="order-table-wrapper">
        <table className="order-table">
          <thead>
            <tr>
              <th scope="col">{partyLabel}</th>
              <th scope="col">Gig</th>
              <th scope="col" className="order-table-due">
                Due on
              </th>
              <th scope="col" className="order-table-total">
                Total
              </th>
              <th scope="col" className="order-table-status">
                Status
              </th>
              <th scope="col" className="order-table-actions-cell">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const party = isSeller ? order.buyer : order.seller
              const nextStatuses = isSeller ? getNextStatuses(order.status) : []
              const amount = isSeller ? order.price : (order.total ?? order.price)

              return (
                <tr key={order.id}>
                  <td data-label={partyLabel}>
                    <div className="order-table-party">
                      {party?.imgUrl && <img src={party.imgUrl} alt="" />}
                      <span>{party?.fullname || `Unknown ${partyLabel.toLowerCase()}`}</span>
                    </div>
                  </td>
                  <td data-label="Gig">
                    <Link to={`/orders/${order.id}`} className="order-table-gig">
                      {order.gig?.title || 'Unknown gig'}
                    </Link>
                  </td>
                  <td
                    data-label="Due on"
                    className={`order-table-due order-due-date${isLateOrder(order) ? ' is-overdue' : ''}`}
                  >
                    {formatOrderDate(order.dueAt)}
                  </td>
                  <td data-label="Total" className="order-table-total">
                    {formatPrice(amount, { withCents: true })}
                  </td>
                  <td data-label="Status" className="order-table-status">
                    <OrderStatusBadge status={order.status} dueAt={order.dueAt} />
                  </td>
                  <td data-label="Actions" className="order-table-actions-cell">
                    <div className="order-table-actions">
                      {nextStatuses.map((status) => (
                        <button
                          key={status}
                          type="button"
                          className="order-status-action"
                          disabled={updatingOrderId === order.id}
                          onClick={() => handleUpdateStatus(order.id, status)}
                        >
                          {ACTION_LABELS[status]}
                        </button>
                      ))}
                      {!isSeller && (
                        <Link to={`/orders/${order.id}`} className="order-status-action">
                          View
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
