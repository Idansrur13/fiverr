import { createHandler, HttpError } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { requireAppUser } from '../_lib/auth.js'
import { UUID_REGEX } from './index.js'

export default createHandler({
  // GET /api/wishlist/[gigId]?excludeUserId= – how many users saved the gig (the gig page's
  // saves count, #192), without the given user. Public: it's only a number.
  async GET(req, res) {
    const gigId = String(req.query.gigId ?? '')
    if (!UUID_REGEX.test(gigId)) throw new HttpError(404, 'Gig not found')
    const excludeUserId = String(req.query.excludeUserId ?? '')

    const count = await prisma.wishlistItem.count({
      where: {
        gigId,
        ...(UUID_REGEX.test(excludeUserId) && { NOT: { userId: excludeUserId } }),
      },
    })
    return res.status(200).json({ count })
  },

  // DELETE /api/wishlist/[gigId] – removes a saved gig (removing one that isn't saved is fine)
  async DELETE(req, res) {
    const user = await requireAppUser(req)
    const gigId = String(req.query.gigId ?? '')
    // Not a UUID can't be a gig, and Prisma would throw on it (a 500 instead of a 404)
    if (!UUID_REGEX.test(gigId)) throw new HttpError(404, 'Gig not found')

    await prisma.wishlistItem.deleteMany({ where: { userId: user.id, gigId } })
    return res.status(200).json({ gigId })
  },
})
