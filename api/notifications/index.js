import { requireAppUser } from '../_lib/auth.js'
import { createHandler } from '../_lib/http.js'
import {
  NOTIFICATION_INCLUDE,
  NOTIFICATIONS_LIMIT,
  toNotificationResponse,
} from '../_lib/notifications.js'
import { prisma } from '../_lib/prisma.js'

// GET /api/notifications – the logged in user's latest updates and how many aren't read (#156)
export default createHandler({
  async GET(req, res) {
    const user = await requireAppUser(req)
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: NOTIFICATIONS_LIMIT,
        include: NOTIFICATION_INCLUDE,
      }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ])

    return res.status(200).json({
      notifications: notifications.map(toNotificationResponse),
      unreadCount,
    })
  },
})
