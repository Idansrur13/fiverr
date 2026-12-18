import { requireAppUser } from '../_lib/auth.js'
import { createHandler, HttpError } from '../_lib/http.js'
import { notifyOrderChange } from '../_lib/notifications.js'
import { ORDER_INCLUDE, toOrderResponse } from '../_lib/order-response.js'
import {
  ACTIVE_ORDER_STATUSES,
  ORDER_STATUSES,
  ORDERS_PAGE_SIZE,
} from '../../shared/order-status.js'
import { prisma } from '../_lib/prisma.js'
import { calcOrderTotal, MAX_ORDER_QUANTITY } from '../../shared/pricing.service.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const STATUS_GROUPS = ['ACTIVE', 'LATE']

export default createHandler({
  async POST(req, res) {
    const user = await requireAppUser(req)
    const { gigId, packageId, quantity = 1, extraIds = [] } = req.body ?? {}
    if (!isUuid(gigId) || !isUuid(packageId)) {
      throw new HttpError(400, 'gigId and packageId must be valid UUIDs')
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_QUANTITY) {
      throw new HttpError(
        400,
        `quantity must be a positive integer no greater than ${MAX_ORDER_QUANTITY}`,
      )
    }

    if (!Array.isArray(extraIds) || extraIds.some((id) => !isUuid(id))) {
      throw new HttpError(400, 'extraIds must be an array of valid UUIDs')
    }
    if (new Set(extraIds).size !== extraIds.length) {
      throw new HttpError(400, 'extraIds must not contain duplicates')
    }

    const gig = await prisma.gig.findUnique({
      where: { id: gigId },
      select: { id: true, ownerId: true, status: true },
    })
    if (!gig || gig.status !== 'ACTIVE') throw new HttpError(404, 'Gig not found')
    if (gig.ownerId === user.id) throw new HttpError(400, 'You cannot order your own gig')

    const pkg = await prisma.package.findFirst({
      where: { id: packageId, gigId },
      select: { id: true, price: true, daysToMake: true },
    })
    if (!pkg) throw new HttpError(404, 'Package not found')

    const selectedExtras = extraIds.length
      ? await prisma.gigExtra.findMany({
          where: { id: { in: extraIds }, gigId },
          select: { id: true, title: true, price: true, extraDays: true },
        })
      : []
    if (selectedExtras.length !== extraIds.length) {
      throw new HttpError(400, 'One or more extras do not belong to this gig')
    }

    // A snapshot, so the order keeps its extras even if the seller edits them later
    const extrasSnapshot = selectedExtras.map((extra) => ({
      id: extra.id,
      title: extra.title,
      price: Number(extra.price),
      extraDays: extra.extraDays,
    }))
    const { daysToMake, ...totals } = calcOrderTotal(
      { price: Number(pkg.price), daysToMake: pkg.daysToMake },
      quantity,
      extrasSnapshot,
    )
    const order = await prisma.order.create({
      data: {
        buyerId: user.id,
        sellerId: gig.ownerId,
        gigId,
        packageId: pkg.id,
        quantity,
        extras: extrasSnapshot,
        ...totals,
        status: 'PENDING',
        dueAt: new Date(Date.now() + daysToMake * 24 * 60 * 60 * 1000),
      },
      include: ORDER_INCLUDE,
    })
    await notifyOrderChange(order, user.id)

    return res.status(201).json(toOrderResponse(order))
  },

  async GET(req, res) {
    const user = await requireAppUser(req)
    const role = getSingleQueryValue(req.query.role) || 'buyer'
    const status = getSingleQueryValue(req.query.status)
    if (!['buyer', 'seller'].includes(role)) throw new HttpError(400, 'Invalid order role')
    if (status && ![...STATUS_GROUPS, ...ORDER_STATUSES].includes(status)) {
      throw new HttpError(400, 'Invalid order status')
    }

    const requestedPage = getPage(req.query.page)
    const userWhere = { [role === 'buyer' ? 'buyerId' : 'sellerId']: user.id }
    const now = new Date()
    const counts = await countOrders(userWhere, now)
    const total = getTotal(counts, status)
    const pageCount = requestedPage ? Math.max(Math.ceil(total / ORDERS_PAGE_SIZE), 1) : 1
    const page = Math.min(requestedPage ?? 1, pageCount)

    const orders = await prisma.order.findMany({
      where: { ...userWhere, ...getStatusWhere(status, now) },
      include: ORDER_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(requestedPage && { skip: (page - 1) * ORDERS_PAGE_SIZE, take: ORDERS_PAGE_SIZE }),
    })

    return res
      .status(200)
      .json({ orders: orders.map(toOrderResponse), counts, total, page, pageCount })
  },
})

async function countOrders(userWhere, now) {
  const [statusGroups, lateCount] = await Promise.all([
    prisma.order.groupBy({ by: ['status'], where: userWhere, _count: { _all: true } }),
    prisma.order.count({ where: { ...userWhere, ...getStatusWhere('LATE', now) } }),
  ])
  const counts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]))
  for (const group of statusGroups) counts[group.status] = group._count._all
  return { ...counts, LATE: lateCount }
}

function getTotal(counts, status) {
  if (status && status !== 'ACTIVE') return counts[status]
  const statuses = status === 'ACTIVE' ? ACTIVE_ORDER_STATUSES : ORDER_STATUSES
  return statuses.reduce((sum, orderStatus) => sum + counts[orderStatus], 0)
}

function getStatusWhere(status, now) {
  if (!status) return {}
  if (status === 'ACTIVE') return { status: { in: ACTIVE_ORDER_STATUSES } }
  if (status === 'LATE') return { status: { in: ACTIVE_ORDER_STATUSES }, dueAt: { lt: now } }
  return { status }
}

function getPage(value) {
  const page = getSingleQueryValue(value)
  if (page === undefined) return null
  if (!/^[1-9]\d{0,5}$/.test(page)) throw new HttpError(400, 'Invalid page')
  return Number(page)
}

function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value)
}

function getSingleQueryValue(value) {
  return Array.isArray(value) ? value[0] : value
}
