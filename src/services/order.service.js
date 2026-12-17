import {
  getNextStatuses,
  getOrderCounts,
  isOrderInStatus,
  isValidStatusTransition,
  ORDERS_PAGE_SIZE,
} from '../../shared/order-status.js'
import { calcOrderTotal, MAX_ORDER_QUANTITY } from '../../shared/pricing.service.js'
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
}

async function query({ buyerId, sellerId, role, status, page } = {}) {
  const resolvedRole = role || (sellerId ? 'seller' : 'buyer')
  if (!['buyer', 'seller'].includes(resolvedRole)) throw new Error('Invalid order role')
  const userId =
    (resolvedRole === 'seller' ? sellerId : buyerId) || userService.getLoggedinUser()?.id
  if (page && isDbId(userId)) return queryDbOrdersPage({ role: resolvedRole, status, page })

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
  const filteredOrders = userOrders.filter((order) => isOrderInStatus(order, status))

  const sortedOrders = filteredOrders.sort(
    (a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt),
  )
  if (!page) return withPaging(sortedOrders, { counts, page: 1, pageCount: 1 })

  const pageCount = Math.max(Math.ceil(sortedOrders.length / ORDERS_PAGE_SIZE), 1)
  const currentPage = Math.min(page, pageCount)
  const start = (currentPage - 1) * ORDERS_PAGE_SIZE
  return withPaging(sortedOrders.slice(start, start + ORDERS_PAGE_SIZE), {
    counts,
    page: currentPage,
    pageCount,
  })
}

async function queryDbOrdersPage({ role, status, page }) {
  const { orders, ...paging } = await httpService.get('orders', { role, status, page })
  return withPaging(orders, paging)
}

function withPaging(orders, { counts, page, pageCount }) {
  return Object.defineProperties(orders, {
    counts: { value: counts },
    page: { value: page },
    pageCount: { value: pageCount },
  })
}

async function queryDbOrders(role) {
  const { orders } = await httpService.get('orders', { role })
  return orders
}

async function add({ gig, buyer, pkg = null, quantity = 1, extraIds = [] }) {
  if (
    !Number.isSafeInteger(Number(quantity)) ||
    Number(quantity) < 1 ||
    Number(quantity) > MAX_ORDER_QUANTITY
  ) {
    throw new Error(`quantity must be a positive integer no greater than ${MAX_ORDER_QUANTITY}`)
  }
  const safeQuantity = Math.floor(Number(quantity))

  if (isDbId(gig.id) && isDbId(pkg?.id)) {
    return httpService.post('orders', {
      gigId: gig.id,
      packageId: pkg.id,
      quantity: safeQuantity,
      extraIds,
    })
  }

  const now = Date.now()
  const selectedExtras = (gig.extras || [])
    .filter((extra) => extraIds.includes(extra.id))
    .map(({ id, title, price, extraDays }) => ({ id, title, price, extraDays }))
  const totals = calcOrderTotal(pkg || gig, safeQuantity, selectedExtras)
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
    quantity: safeQuantity,
    extras: selectedExtras,
    ...totals,
    status: 'PENDING',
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

function isDbId(id) {
  return typeof id === 'string' && UUID_REGEX.test(id)
}

function getTimestamp(value) {
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}
