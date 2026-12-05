import { isLateOrder } from '../../shared/order-status.js'

const STATUS_LABELS = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In progress',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

export function OrderStatusBadge({ status, dueAt, now }) {
  const isLate = isLateOrder({ status, dueAt }, now)
  const label = isLate ? 'Late' : STATUS_LABELS[status] || status
  const badgeStatus = isLate ? 'LATE' : status

  return (
    <span className="order-status-badge" data-status={badgeStatus}>
      {label}
    </span>
  )
}
