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
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
  const [localOrders, dbOrders] = await Promise.all([
    storageService.query(STORAGE_KEY),
    isDbId(userId) ? queryDbOrders(resolvedRole) : [],
  ])
  const userOrders = [
    ...dbOrders,
    ...localOrders.filter((order) =>
      resolvedRole === 'seller'
        ? (order.sellerId || order.seller?.id) === userId
        : (order.buyerId || order.buyer?.id) === userId,
    ),
  ]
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

async function queryDbOrders(role) {
  const { orders } = await httpService.get('orders', { role })
  return orders
}

async function add({ gig, buyer, pkg = null, quantity = 1, extraIds = [] }) {
  if (isDbId(gig.id) && isDbId(pkg?.id)) {
    return httpService.post('orders', { gigId: gig.id, packageId: pkg.id })
  }

  const now = Date.now()
  const selectedExtras = (gig.extras || [])
    .filter((extra) => extraIds.includes(extra.id))
    .map(({ id, title, price, extraDays }) => ({ id, title, price, extraDays }))
  const totals = calcOrderTotal(pkg || gig, quantity, selectedExtras)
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
    quantity: Math.max(1, Math.floor(Number(quantity) || 1)),
    extras: selectedExtras,
    ...totals,
    status: 'PENDING',
    requirements: null,
    requirementFiles: [],
    requirementsAt: null,
    createdAt: now,
    dueAt: now + totals.daysToMake * 24 * 60 * 60 * 1000,
  }

  return storageService.post(STORAGE_KEY, order)
}

function getById(orderId) {
  if (isDbId(orderId)) return httpService.get(`orders/${orderId}`)
  return storageService.get(STORAGE_KEY, orderId)
}

async function updateStatus(orderId, status) {
  if (isDbId(orderId)) return httpService.patch(`orders/${orderId}/status`, { status })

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
  if (isDbId(orderId)) {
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

function isDbId(id) {
  return typeof id === 'string' && UUID_REGEX.test(id)
}

function getTimestamp(value) {
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}
