import { createHandler } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { requireAppUser } from '../_lib/auth.js'

// DELETE /api/wishlist/[gigId] – removes a saved gig (removing one that isn't saved is fine)
export default createHandler({
  async DELETE(req, res) {
    const user = await requireAppUser(req)
    const gigId = String(req.query.gigId ?? '')

    await prisma.wishlistItem.deleteMany({ where: { userId: user.id, gigId } })
    return res.status(200).json({ gigId })
  },
})
