import {
  getNextStatuses,
  getOrderCounts,
  isLateOrder,
  isValidStatusTransition,
} from '../../shared/order-status.js'
import { calcOrderTotal, MAX_ORDER_QUANTITY } from '../../shared/pricing.service.js'
import { storageService } from './storage.service'
import { userService } from './user.service'

export { getNextStatuses, isValidStatusTransition }

const STORAGE_KEY = 'orderDB'

export const orderService = {
  query,
  add,
  getById,
  updateStatus,
}

async function query({ buyerId, sellerId, role, status } = {}) {
  const orders = await storageService.query(STORAGE_KEY)
  const resolvedRole = role || (sellerId ? 'seller' : 'buyer')
  if (!['buyer', 'seller'].includes(resolvedRole)) throw new Error('Invalid order role')
  const userId =
    (resolvedRole === 'seller' ? sellerId : buyerId) || userService.getLoggedinUser()?.id
  const userOrders = orders.filter(
    (order) =>
      (resolvedRole === 'seller'
        ? (order.sellerId || order.seller?.id) === userId
        : (order.buyerId || order.buyer?.id) === userId),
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

async function add({ gig, buyer, pkg = null, quantity = 1, extraIds = [] }) {
  const now = Date.now()
<<<<<<< HEAD
  if (
    !Number.isSafeInteger(Number(quantity)) ||
    Number(quantity) < 1 ||
    Number(quantity) > MAX_ORDER_QUANTITY
  ) {
    throw new Error(`quantity must be a positive integer no greater than ${MAX_ORDER_QUANTITY}`)
  }
  const safeQuantity = Math.floor(Number(quantity))
  const selectedExtras = (gig.extras || [])
    .filter((extra) => extraIds.includes(extra.id))
    .map(({ id, title, price, extraDays }) => ({ id, title, price, extraDays }))
  const totals = calcOrderTotal(pkg || gig, safeQuantity, selectedExtras)
=======
  const selectedExtras = (gig.extras || [])
    .filter((extra) => extraIds.includes(extra.id))
    .map(({ id, title, price, extraDays }) => ({ id, title, price, extraDays }))
  const totals = calcOrderTotal(pkg || gig, quantity, selectedExtras)
>>>>>>> a2264fe7adfd6213e85026cb94fd6c02f1564d99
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
<<<<<<< HEAD
    quantity: safeQuantity,
=======
    quantity: Math.max(1, Math.floor(Number(quantity) || 1)),
>>>>>>> a2264fe7adfd6213e85026cb94fd6c02f1564d99
    extras: selectedExtras,
    ...totals,
    status: 'PENDING',
    createdAt: now,
    dueAt: now + totals.daysToMake * 24 * 60 * 60 * 1000,
  }

  return storageService.post(STORAGE_KEY, order)
}

function getById(orderId) {
  return storageService.get(STORAGE_KEY, orderId)
}

async function updateStatus(orderId, status) {
  const order = await getById(orderId)
  if (!isValidStatusTransition(order.status, status)) {
    throw new Error(`Cannot change order status from ${order.status} to ${status}`)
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

function getTimestamp(value) {
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}
