import {
  getNextStatuses,
  getOrderCounts,
  isLateOrder,
  isValidStatusTransition,
} from '../../shared/order-status.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { httpService } from './http.service'
import { storageService } from './storage.service'
import { userService } from './user.service'

export { getNextStatuses, isValidStatusTransition }

const STORAGE_KEY = 'orderDB'

export const orderService = {
  query,
  add,
  getById,
  updateStatus,
  sendRequirements,
}

async function query({ buyerId, sellerId, role, status } = {}) {
  const resolvedRole = role || (sellerId ? 'seller' : 'buyer')
  if (!['buyer', 'seller'].includes(resolvedRole)) throw new Error('Invalid order role')
  const userId =
    (resolvedRole === 'seller' ? sellerId : buyerId) || userService.getLoggedinUser()?.id
  if (isUuid(userId)) {
    const response = await httpService.get('orders', {
      role: resolvedRole,
      ...(status ? { status } : {}),
    })
    Object.defineProperty(response.orders, 'counts', { value: response.counts })
    return response.orders
  }

  const orders = await storageService.query(STORAGE_KEY)
  const userOrders = orders.filter((order) =>
    resolvedRole === 'seller'
      ? (order.sellerId || order.seller?.id) === userId
      : (order.buyerId || order.buyer?.id) === userId,
  )
  const counts = getOrderCounts(userOrders)
  const filteredOrders = userOrders.filter((order) => {
    if (!status) return true
    return status === 'LATE' ? isLateOrder(order) : order.status === status
  })

  const sortedOrders = filteredOrders.sort(
    (a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt),
  )
  Object.defineProperty(sortedOrders, 'counts', { value: counts })
  return sortedOrders
}

async function add({ gig, buyer, pkg = null }) {
  if (isUuid(gig.id) && isUuid(pkg?.id)) {
    return httpService.post('orders', { gigId: gig.id, packageId: pkg.id })
  }

  const now = Date.now()
  const orderPrice = Number((pkg || gig).price)
  const totals = calcOrderTotal(orderPrice)
  const daysToMake = Number((pkg || gig).daysToMake)
  const order = {
    buyer,
    buyerId: buyer.id,
    seller: gig.owner,
    sellerId: gig.owner?.id,
    gig: {
      id: gig.id,
      title: gig.title,
      imgUrl: gig.images?.[0] || '',
    },
    gigId: gig.id,
    package: pkg,
    packageId: pkg?.id,
    ...totals,
    status: 'PENDING',
    requirements: null,
    requirementFiles: [],
    requirementsAt: null,
    createdAt: now,
    dueAt: now + daysToMake * 24 * 60 * 60 * 1000,
  }

  return storageService.post(STORAGE_KEY, order)
}

function getById(orderId) {
  if (isUuid(orderId)) return httpService.get(`orders/${orderId}`)
  return storageService.get(STORAGE_KEY, orderId)
}

async function updateStatus(orderId, status) {
  if (isUuid(orderId)) return httpService.patch(`orders/${orderId}/status`, { status })

  const order = await getById(orderId)
  if (!isValidStatusTransition(order.status, status)) {
    throw new Error(`Cannot change order status from ${order.status} to ${status}`)
  }
  if (status === 'IN_PROGRESS' && !hasRequirements(order)) {
    throw new Error('Order requirements must be sent before starting the order')
  }

  const updatedAt = Date.now()
  return storageService.put(STORAGE_KEY, {
    ...order,
    status,
    updatedAt,
    ...(status === 'IN_PROGRESS' ? { startedAt: updatedAt } : {}),
    ...(status === 'DELIVERED' ? { deliveredAt: updatedAt } : {}),
    ...(status === 'COMPLETED' ? { completedAt: updatedAt } : {}),
    ...(status === 'CANCELLED' ? { cancelledAt: updatedAt } : {}),
  })
}

async function sendRequirements(orderId, { text, files = [] }) {
  const requirements = typeof text === 'string' ? text.trim() : ''
  if (requirements.length < 10 || requirements.length > 2500) {
    throw new Error('Requirements must be between 10 and 2500 characters')
  }
  if (!Array.isArray(files) || files.length > 5) {
    throw new Error('Add up to 5 files')
  }
  if (isUuid(orderId)) {
    return httpService.put(`orders/${orderId}/requirements`, { text: requirements, files })
  }

  const order = await getById(orderId)
  if (order.status !== 'PENDING')
    throw new Error('Requirements can only be sent for pending orders')
  if (hasRequirements(order)) throw new Error('Requirements have already been sent')
  const updatedOrder = {
    ...order,
    requirements,
    requirementFiles: files,
    requirementsAt: Date.now(),
    updatedAt: Date.now(),
  }
  return storageService.put(STORAGE_KEY, updatedOrder)
}

function hasRequirements(order) {
  return Boolean(
    order.requirementsAt || (typeof order.requirements === 'string' && order.requirements.trim()),
  )
}

function isUuid(value) {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  )
}

function getTimestamp(value) {
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}
