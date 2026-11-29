import { createHandler, HttpError } from '../../_lib/http.js'
import { prisma } from '../../_lib/prisma.js'
import { requireAppUser } from '../../_lib/auth.js'
import { SELLER_GIG_INCLUDE, toSellerGig } from '../../_lib/seller-gig.js'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default createHandler({
  async GET(req, res) {
    const user = await requireAppUser(req)
    const gigId = String(req.query.id ?? '')
    if (!UUID_REGEX.test(gigId)) throw new HttpError(404, 'Gig not found')

    const gig = await prisma.gig.findFirst({
      where: { id: gigId, ownerId: user.id },
      include: SELLER_GIG_INCLUDE,
    })
    if (!gig) throw new HttpError(404, 'Gig not found')

    return res.status(200).json(toSellerGig(gig))
  },
})
