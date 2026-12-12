import { createHandler, HttpError } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { requireAppUser } from '../_lib/auth.js'
import { buildGigWhere, findGigIdsPage, getGigPaging } from '../_lib/gig-filter.js'
import { GIG_PREVIEW_INCLUDE, toGigPreviews } from '../_lib/gig-preview.js'
import { SELLER_GIG_INCLUDE, toSellerGig } from '../_lib/seller-gig.js'
import { validateGig } from '../_lib/validate-gig.js'

export default createHandler({
  async POST(req, res) {
    const user = await requireAppUser(req)
    if (!user.isSeller) throw new HttpError(403, 'Only sellers can create gigs')

    const { packages, ...gigData } = await validateGig(req.body)
    const gig = await prisma.gig.create({
      data: { ...gigData, ownerId: user.id, packages: { create: packages } },
      include: SELLER_GIG_INCLUDE,
    })

    return res.status(201).json(toSellerGig(gig))
  },

  async GET(req, res) {
    const where = { ...buildGigWhere(req.query), status: 'ACTIVE' }
    const { ids, total, page, pageCount } = await findGigIdsPage(
      prisma,
      where,
      getGigPaging(req.query),
    )

    const gigs = await prisma.gig.findMany({
      where: { id: { in: ids } },
      include: GIG_PREVIEW_INCLUDE,
    })
    // findMany doesn't keep the order of `ids`, so put the gigs back in the sorted order
    const gigsById = new Map(gigs.map((gig) => [gig.id, gig]))
    const sortedGigs = ids.map((id) => gigsById.get(id)).filter(Boolean)

    const previews = await toGigPreviews(prisma, sortedGigs)

    return res.status(200).json({ gigs: previews, total, page, pageCount })
  },
})
