import { requireAppUser } from '../../_lib/auth.js'
import { createHandler, HttpError } from '../../_lib/http.js'
import { ORDER_INCLUDE, toOrderResponse } from '../../_lib/order-response.js'
import { getNextStatuses } from '../../../shared/order-status.js'
import { prisma } from '../../_lib/prisma.js'

const STATUS_DATE_FIELDS = {
  IN_PROGRESS: 'startedAt',
  DELIVERED: 'deliveredAt',
  COMPLETED: 'completedAt',
  CANCELLED: 'cancelledAt',
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default createHandler({
  async PATCH(req, res) {
    const user = await requireAppUser(req)
    const orderId = getOrderId(req.query.id)
    if (!isUuid(orderId)) throw new HttpError(400, 'Invalid order id')

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { package: { select: { revisions: true } } },
    })
    if (!order) throw new HttpError(404, 'Order not found')

    const nextStatus = req.body?.status
    const role = order.sellerId === user.id ? 'seller' : order.buyerId === user.id ? 'buyer' : null
    if (!role) throw new HttpError(403, 'You are not allowed to update this order')

    if (!getNextStatuses(order.status, role).includes(nextStatus)) {
      const otherRole = role === 'seller' ? 'buyer' : 'seller'
      if (getNextStatuses(order.status, otherRole).includes(nextStatus)) {
        throw new HttpError(403, `Only the other order party can move the order to ${nextStatus}`)
      }
      throw new HttpError(400, `Cannot change order status from ${order.status} to ${nextStatus}`)
    }

    const isRevision = order.status === 'DELIVERED' && nextStatus === 'IN_PROGRESS'
    const revisionMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
    if (isRevision && !revisionMessage) {
      throw new HttpError(400, 'A message is required when requesting a revision')
    }
    if (isRevision && order.revisionsUsed >= Number(order.package.revisions)) {
      throw new HttpError(400, 'No revisions remaining')
    }

    const updatedAt = new Date()
    const result = await prisma.order.updateMany({
      where: {
        id: orderId,
        status: order.status,
        ...(role === 'seller' ? { sellerId: user.id } : { buyerId: user.id }),
        ...(isRevision ? { revisionsUsed: order.revisionsUsed } : {}),
      },
      data: {
        status: nextStatus,
        // A revision sends the order back to IN_PROGRESS, so it keeps the first startedAt
        ...(isRevision ? {} : { [STATUS_DATE_FIELDS[nextStatus]]: updatedAt }),
        ...(isRevision
          ? {
              revisionsUsed: { increment: 1 },
              revisionMessage,
              revisionRequestedAt: updatedAt,
            }
          : {}),
      },
    })
    if (result.count === 0) throw new HttpError(409, 'Order status changed by another request')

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
