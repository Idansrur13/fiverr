import { requireAppUser } from '../_lib/auth.js'
import { createHandler, HttpError } from '../_lib/http.js'
import { ORDER_INCLUDE, toOrderResponse } from '../_lib/order-response.js'
import { ORDER_STATUSES, getOrderCounts, isLateOrder } from '../../shared/order-status.js'
import { prisma } from '../_lib/prisma.js'
import { calcOrderTotal, MAX_ORDER_QUANTITY } from '../../shared/pricing.service.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default createHandler({
  async POST(req, res) {
    const user = await requireAppUser(req)
    const { gigId, packageId, quantity = 1, extraIds = [] } = req.body ?? {}
<<<<<<< HEAD
    if (!isUuid(gigId) || !isUuid(packageId)) {
      throw new HttpError(400, 'gigId and packageId must be valid UUIDs')
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_QUANTITY) {
      throw new HttpError(
        400,
        `quantity must be a positive integer no greater than ${MAX_ORDER_QUANTITY}`,
      )
=======
    if (!isUuid(gigId) || (packageId != null && !isUuid(packageId))) {
      throw new HttpError(400, 'gigId and packageId must be valid UUIDs')
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new HttpError(400, 'quantity must be a positive integer')
>>>>>>> a2264fe7adfd6213e85026cb94fd6c02f1564d99
    }
    if (!Array.isArray(extraIds) || extraIds.some((id) => !isUuid(id))) {
      throw new HttpError(400, 'extraIds must be an array of valid UUIDs')
    }
    if (new Set(extraIds).size !== extraIds.length) {
      throw new HttpError(400, 'extraIds must not contain duplicates')
    }

    const gig = await prisma.gig.findUnique({
      where: { id: gigId },
      select: { id: true, ownerId: true, status: true, price: true, daysToMake: true },
    })
    if (!gig || gig.status !== 'ACTIVE') throw new HttpError(404, 'Gig not found')
    if (gig.ownerId === user.id) throw new HttpError(400, 'You cannot order your own gig')

    const pkg = packageId
      ? await prisma.package.findFirst({
          where: { id: packageId, gigId },
          select: { id: true, price: true, daysToMake: true },
        })
      : null
    if (packageId && !pkg) throw new HttpError(404, 'Package not found')

    const selectedExtras = extraIds.length
      ? await prisma.gigExtra.findMany({
          where: { id: { in: extraIds }, gigId },
          select: { id: true, title: true, price: true, extraDays: true },
        })
      : []
    if (selectedExtras.length !== extraIds.length) {
      throw new HttpError(400, 'One or more extras do not belong to this gig')
    }

<<<<<<< HEAD
=======
    const pricingBase = pkg
      ? { price: Number(pkg.price), daysToMake: pkg.daysToMake }
      : { price: Number(gig.price), daysToMake: gig.daysToMake }
>>>>>>> a2264fe7adfd6213e85026cb94fd6c02f1564d99
    const extrasSnapshot = selectedExtras.map((extra) => ({
      id: extra.id,
      title: extra.title,
      price: Number(extra.price),
      extraDays: extra.extraDays,
    }))
<<<<<<< HEAD
    const { daysToMake, ...totals } = calcOrderTotal(
      { price: Number(pkg.price), daysToMake: pkg.daysToMake },
      quantity,
      extrasSnapshot,
    )
=======
    const { daysToMake, ...totals } = calcOrderTotal(pricingBase, quantity, extrasSnapshot)
>>>>>>> a2264fe7adfd6213e85026cb94fd6c02f1564d99
    const order = await prisma.order.create({
      data: {
        buyerId: user.id,
        sellerId: gig.ownerId,
        gigId,
        packageId: pkg?.id,
        quantity,
        extras: extrasSnapshot,
        ...totals,
        status: 'PENDING',
        dueAt: new Date(Date.now() + daysToMake * 24 * 60 * 60 * 1000),
      },
      include: ORDER_INCLUDE,
    })

    return res.status(201).json(toOrderResponse(order))
  },

  async GET(req, res) {
    const user = await requireAppUser(req)
    const role = getSingleQueryValue(req.query.role) || 'buyer'
    const status = getSingleQueryValue(req.query.status)
    if (!['buyer', 'seller'].includes(role)) throw new HttpError(400, 'Invalid order role')
    if (status && status !== 'LATE' && !ORDER_STATUSES.includes(status)) {
      throw new HttpError(400, 'Invalid order status')
    }

    const allOrders = await prisma.order.findMany({
      where: { [role === 'buyer' ? 'buyerId' : 'sellerId']: user.id },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    })
    const counts = getOrderCounts(allOrders)
    const orders = allOrders.filter((order) =>
      status === 'LATE' ? isLateOrder(order) : !status || order.status === status,
    )

    return res.status(200).json({ orders: orders.map(toOrderResponse), counts })
  },
})

function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value)
}

function getSingleQueryValue(value) {
  return Array.isArray(value) ? value[0] : value
}
