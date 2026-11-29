import { createHandler, HttpError } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { requireAppUser } from '../_lib/auth.js'
import { SELLER_GIG_INCLUDE, toSellerGig } from '../_lib/seller-gig.js'
import { GIG_STATUSES } from '../_lib/validate-gig.js'

export default createHandler({
  async GET(req, res) {
    const user = await requireAppUser(req)
    const status = Array.isArray(req.query.status) ? req.query.status[0] : req.query.status
    if (status && !GIG_STATUSES.includes(status)) {
      throw new HttpError(400, `status must be one of ${GIG_STATUSES.join(', ')}`)
    }

    const gigs = await prisma.gig.findMany({
      where: { ownerId: user.id, ...(status ? { status } : {}) },
      include: SELLER_GIG_INCLUDE,
      orderBy: { createdAt: 'desc' },
    })

    return res.status(200).json(gigs.map(toSellerGig))
  },
})
