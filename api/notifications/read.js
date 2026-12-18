import { requireAppUser } from '../_lib/auth.js'
import { createHandler } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'

// POST /api/notifications/read – opening the bell marks all of the user's updates as read (#156)
export default createHandler({
  async POST(req, res) {
    const user = await requireAppUser(req)
    await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    })
    return res.status(200).json({ unreadCount: 0 })
  },
})
