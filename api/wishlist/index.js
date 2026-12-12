import { createHandler, HttpError } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { requireAppUser } from '../_lib/auth.js'
import { GIG_PREVIEW_INCLUDE, toGigPreviews } from '../_lib/gig-preview.js'

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The logged in user's saved gigs (#143). A gig that isn't ACTIVE anymore is left out.
export default createHandler({
  // GET /api/wishlist – the saved gigs in the card shape, the last saved first
  // GET /api/wishlist?ids=1 – only their ids, for the hearts on the cards
  async GET(req, res) {
    const user = await requireAppUser(req)
    const items = await prisma.wishlistItem.findMany({
      where: { userId: user.id, gig: { status: 'ACTIVE' } },
      orderBy: { createdAt: 'desc' },
      include: { gig: { include: GIG_PREVIEW_INCLUDE } },
    })

    if (req.query.ids) return res.status(200).json(items.map((item) => item.gigId))
    const previews = await toGigPreviews(
      prisma,
      items.map((item) => item.gig),
    )
    return res.status(200).json(previews)
  },

  // POST /api/wishlist { gigId } – saving a gig twice is fine
  async POST(req, res) {
    const user = await requireAppUser(req)
    const gigId = String(req.body?.gigId ?? '')
    if (!UUID_REGEX.test(gigId)) throw new HttpError(404, 'Gig not found')

    // Only an ACTIVE gig can be saved, like GET returns only ACTIVE gigs
    const gig = await prisma.gig.findFirst({
      where: { id: gigId, status: 'ACTIVE' },
      select: { id: true },
    })
    if (!gig) throw new HttpError(404, 'Gig not found')

    await prisma.wishlistItem.upsert({
      where: { userId_gigId: { userId: user.id, gigId } },
      update: {},
      create: { userId: user.id, gigId },
    })
    return res.status(201).json({ gigId })
  },
})
