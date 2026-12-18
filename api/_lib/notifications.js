import { prisma } from './prisma.js'

export const NOTIFICATIONS_LIMIT = 20

// What happened in the order, by its new status (#156)
const TYPE_BY_STATUS = {
  PENDING: 'ORDER_CREATED',
  IN_PROGRESS: 'ORDER_STARTED',
  DELIVERED: 'ORDER_DELIVERED',
  COMPLETED: 'ORDER_COMPLETED',
  CANCELLED: 'ORDER_CANCELLED',
}

export const NOTIFICATION_INCLUDE = {
  actor: { select: { id: true, fullname: true, imgUrl: true } },
  order: { select: { id: true, gig: { select: { title: true } } } },
}

// Tells the user's open tabs that there's something new, so the bell reloads without a refresh.
// The realtime channel (`notifyUser`, `realtimeService`) comes with #137; until then the bell
// reloads on login and when it's opened.
let notifyUser = async () => {}

// For #137 to plug `notifyUser` in, and for the tests to check that it's called
export function setNotifyUser(fn) {
  notifyUser = fn
}

export async function createNotification({ userId, actorId, orderId, type }) {
  const notification = await prisma.notification.create({
    data: { userId, actorId, orderId, type },
  })
  await notifyUser(userId, 'notification')
  return notification
}

// The other side of the order gets the update: the seller when the buyer orders, the buyer when
// the seller starts or delivers, and so on. A notification that fails never fails the order.
export async function notifyOrderChange(order, actorId) {
  const type = TYPE_BY_STATUS[order.status]
  if (!type) return null
  const userId = actorId === order.buyerId ? order.sellerId : order.buyerId

  try {
    return await createNotification({ userId, actorId, orderId: order.id, type })
  } catch {
    // The order already changed; a missing update in the bell is better than a failed order
    return null
  }
}

export function toNotificationResponse(notification) {
  return {
    id: notification.id,
    type: notification.type,
    orderId: notification.orderId,
    gigTitle: notification.order?.gig?.title ?? null,
    actor: notification.actor,
    createdAt: notification.createdAt,
    isRead: Boolean(notification.readAt),
  }
}
