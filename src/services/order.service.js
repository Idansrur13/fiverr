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
  addDelivery,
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
    revisionsUsed: 0,
    deliveries: [],
    createdAt: now,
    dueAt: now + totals.daysToMake * 24 * 60 * 60 * 1000,
  }

  return storageService.post(STORAGE_KEY, order)
}

function getById(orderId) {
  if (isDbId(orderId)) return httpService.get(`orders/${orderId}`).then(normalizeOrder)
  return storageService.get(STORAGE_KEY, orderId).then(normalizeOrder)
}

function normalizeOrder(order) {
  return {
    ...order,
    deliveries: [...(order.deliveries || [])].sort(
      (first, second) => getTimestamp(second.createdAt) - getTimestamp(first.createdAt),
    ),
    revisionsUsed: order.revisionsUsed || 0,
  }
}

async function updateStatus(orderId, status, role, { message } = {}) {
  if (isDbId(orderId)) {
    const body = typeof message === 'string' ? { status, message } : { status }
    return httpService.patch(`orders/${orderId}/status`, body).then(normalizeOrder)
  }

  const order = await getById(orderId)
  const resolvedRole = role || getOrderRole(order)
  if (!isValidStatusTransition(order.status, status, resolvedRole)) {
    throw new Error(`Cannot change order status from ${order.status} to ${status}`)
  }

  const isRevision = order.status === 'DELIVERED' && status === 'IN_PROGRESS'
  if (isRevision && order.revisionsUsed >= Number(order.package?.revisions || 0)) {
    throw new Error('No revisions remaining')
  }
  const revisionRequest = typeof message === 'string' ? message.trim() : ''
  if (isRevision && !revisionRequest) {
    throw new Error('A message is required when requesting a revision')
  }

  const updatedAt = Date.now()
  const updatedOrder = await storageService.put(STORAGE_KEY, {
    ...order,
    status,
    updatedAt,
    ...(status === 'IN_PROGRESS' ? { startedAt: updatedAt } : {}),
    ...(status === 'DELIVERED' ? { deliveredAt: updatedAt } : {}),
    ...(status === 'COMPLETED' ? { completedAt: updatedAt } : {}),
    ...(status === 'CANCELLED' ? { cancelledAt: updatedAt } : {}),
    ...(isRevision
      ? {
          revisionsUsed: order.revisionsUsed + 1,
          revisionMessage: revisionRequest,
          revisionRequestedAt: updatedAt,
        }
      : {}),
  })
  return updatedOrder
}

async function addDelivery(orderId, { message, files = [] }) {
  if (isDbId(orderId)) {
    return httpService.post(`orders/${orderId}/deliveries`, { message, files }).then(normalizeOrder)
  }

  const order = await getById(orderId)
  if (getOrderRole(order) !== 'seller') throw new Error('Only the seller can deliver this order')
  if (order.status !== 'IN_PROGRESS') throw new Error('Only orders in progress can be delivered')
  const deliveryMessage = typeof message === 'string' ? message.trim() : ''
  if (deliveryMessage.length < 10 || deliveryMessage.length > 2000) {
    throw new Error('Delivery message must be between 10 and 2000 characters')
  }
  if (!Array.isArray(files) || files.length > 5 || files.some((file) => typeof file !== 'string')) {
    throw new Error('Delivery files must be up to 5 URLs')
  }

  const delivery = {
    id: crypto.randomUUID(),
    message: deliveryMessage,
    files,
    createdAt: Date.now(),
  }
  const updatedOrder = await storageService.put(STORAGE_KEY, {
    ...order,
    status: 'DELIVERED',
    deliveredAt: delivery.createdAt,
    deliveries: [delivery, ...order.deliveries],
  })
  return updatedOrder
}

function getOrderRole(order) {
  const userId = userService.getLoggedinUser()?.id
  if (userId && userId === (order.sellerId || order.seller?.id)) return 'seller'
  if (userId && userId === (order.buyerId || order.buyer?.id)) return 'buyer'
  return null
}

function isDbId(id) {
  return typeof id === 'string' && UUID_REGEX.test(id)
}

function getTimestamp(value) {
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}
