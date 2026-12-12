import { requireAppUser } from '../../_lib/auth.js'
import { createHandler, HttpError } from '../../_lib/http.js'
import { ORDER_INCLUDE, toOrderResponse } from '../../_lib/order-response.js'
import { prisma } from '../../_lib/prisma.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MIN_REQUIREMENTS_LENGTH = 10
const MAX_REQUIREMENTS_LENGTH = 2500
const MAX_REQUIREMENT_FILES = 5

export default createHandler({
  async PUT(req, res) {
    const user = await requireAppUser(req)
    const orderId = getOrderId(req.query.id)
    if (!isUuid(orderId)) throw new HttpError(400, 'Invalid order id')

    const order = await prisma.order.findUnique({ where: { id: orderId } })
    if (!order) throw new HttpError(404, 'Order not found')
    if (order.buyerId !== user.id) {
      throw new HttpError(403, 'Only the buyer can send order requirements')
    }
    if (order.requirementsAt || order.requirements !== null) {
      throw new HttpError(409, 'Requirements have already been sent')
    }
    if (order.status !== 'PENDING') {
      throw new HttpError(400, 'Requirements can only be sent for pending orders')
    }

    const { text, files } = req.body ?? {}
    const requirements = typeof text === 'string' ? text.trim() : ''
    if (
      requirements.length < MIN_REQUIREMENTS_LENGTH ||
      requirements.length > MAX_REQUIREMENTS_LENGTH
    ) {
      throw new HttpError(
        400,
        `Requirements must be between ${MIN_REQUIREMENTS_LENGTH} and ${MAX_REQUIREMENTS_LENGTH} characters`,
      )
    }
    if (
      files !== undefined &&
      (!Array.isArray(files) ||
        files.length > MAX_REQUIREMENT_FILES ||
        files.some((file) => !isHttpUrl(file)))
    ) {
      throw new HttpError(400, `Add up to ${MAX_REQUIREMENT_FILES} valid file URLs`)
    }

    const requirementsAt = new Date()
    const result = await prisma.order.updateMany({
      where: {
        id: orderId,
        buyerId: user.id,
        status: 'PENDING',
        requirements: null,
        requirementsAt: null,
      },
      data: { requirements, requirementFiles: files || [], requirementsAt },
    })
    if (result.count === 0) {
      const currentOrder = await prisma.order.findUnique({ where: { id: orderId } })
      if (currentOrder?.requirementsAt || currentOrder?.requirements !== null) {
        throw new HttpError(409, 'Requirements have already been sent')
      }
      if (currentOrder?.status !== 'PENDING') {
        throw new HttpError(400, 'Requirements can only be sent for pending orders')
      }
      throw new HttpError(409, 'Order changed by another request')
    }

    const updatedOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    })
    return res.status(200).json(toOrderResponse(updatedOrder))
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
