import { requireAppUser } from '../../_lib/auth.js'
import { createHandler, HttpError } from '../../_lib/http.js'
import { ORDER_INCLUDE, toOrderResponse } from '../../_lib/order-response.js'
import { prisma } from '../../_lib/prisma.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_FILES = 5

export default createHandler({
  async POST(req, res) {
    const user = await requireAppUser(req)
    const orderId = getOrderId(req.query.id)
    if (!isUuid(orderId)) throw new HttpError(400, 'Invalid order id')

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
    const files = req.body?.files ?? []
    if (message.length < 10 || message.length > 2000) {
      throw new HttpError(400, 'Delivery message must be between 10 and 2000 characters')
    }
    if (
      !Array.isArray(files) ||
      files.length > MAX_FILES ||
      files.some((file) => !isHttpUrl(file))
    ) {
      throw new HttpError(400, 'Delivery files must be up to 5 valid URLs')
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, sellerId: true, status: true },
    })
    if (!order) throw new HttpError(404, 'Order not found')
    if (order.sellerId !== user.id)
      throw new HttpError(403, 'Only the seller can deliver this order')
    if (order.status !== 'IN_PROGRESS') {
      throw new HttpError(400, 'Only orders in progress can be delivered')
    }

    const updatedOrder = await prisma.$transaction(async (transaction) => {
      const result = await transaction.order.updateMany({
        where: { id: orderId, sellerId: user.id, status: 'IN_PROGRESS' },
        data: { status: 'DELIVERED', deliveredAt: new Date() },
      })
      if (result.count === 0) throw new HttpError(409, 'Order status changed by another request')

      await transaction.delivery.create({
        data: { orderId, message, files },
      })

      return transaction.order.findUnique({
        where: { id: orderId },
        include: ORDER_INCLUDE,
      })
    })

    return res.status(201).json(toOrderResponse(updatedOrder))
  },
})

function getOrderId(value) {
  return Array.isArray(value) ? value[0] : value
}

function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value)
}

function isHttpUrl(value) {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}
