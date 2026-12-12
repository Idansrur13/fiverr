export const ORDER_STATUSES = ['PENDING', 'IN_PROGRESS', 'DELIVERED', 'COMPLETED', 'CANCELLED']

const NEXT_STATUSES_BY_STATUS = {
  PENDING: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['DELIVERED'],
  DELIVERED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
}

export function getNextStatuses(status) {
  return NEXT_STATUSES_BY_STATUS[status] || []
}

export function isValidStatusTransition(currentStatus, nextStatus) {
  return getNextStatuses(currentStatus).includes(nextStatus)
}

export function isLateOrder(order, now = Date.now()) {
  if (!['PENDING', 'IN_PROGRESS'].includes(order?.status) || order.dueAt == null) return false
  const dueAt = new Date(order.dueAt).getTime()
  return Number.isFinite(dueAt) && dueAt < now
}

export function getOrderCounts(orders, now = Date.now()) {
  const counts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]))
  counts.LATE = 0

  for (const order of orders) {
    if (Object.hasOwn(counts, order.status)) counts[order.status] += 1
    if (isLateOrder(order, now)) counts.LATE += 1
  }

  return counts
}
