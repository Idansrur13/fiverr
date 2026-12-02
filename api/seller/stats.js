import { createHandler, HttpError } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { requireAppUser } from '../_lib/auth.js'
import { ORDER_INCLUDE, toOrderResponse } from '../_lib/order-response.js'

const ACTIVE_STATUSES = ['PENDING', 'IN_PROGRESS', 'DELIVERED']
const EXPECTED_INCOME_STATUSES = ['IN_PROGRESS', 'DELIVERED']
const LATEST_ORDERS_COUNT = 5

export default createHandler({
  async GET(req, res) {
    const user = await requireAppUser(req)
    if (!user.isSeller) throw new HttpError(403, 'Only sellers have a dashboard')

    const [statusGroups, reviewStats, latestOrders] = await Promise.all([
      prisma.order.groupBy({
        by: ['status'],
        where: { sellerId: user.id },
        _sum: { price: true },
        _count: { _all: true },
      }),
      prisma.review.aggregate({
        where: { gig: { ownerId: user.id } },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      prisma.order.findMany({
        where: { sellerId: user.id },
        include: ORDER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        take: LATEST_ORDERS_COUNT,
      }),
    ])

    function sumPrices(statuses) {
      const total = statusGroups
        .filter((group) => statuses.includes(group.status))
        .reduce((sum, group) => sum + Number(group._sum.price ?? 0), 0)
      return Math.round(total * 100) / 100
    }

    function countOrders(statuses) {
      return statusGroups
        .filter((group) => statuses.includes(group.status))
        .reduce((count, group) => count + group._count._all, 0)
    }

    const avgRating = reviewStats._avg.rating

    return res.status(200).json({
      netIncome: sumPrices(['COMPLETED']),
      expectedIncome: sumPrices(EXPECTED_INCOME_STATUSES),
      activeOrders: countOrders(ACTIVE_STATUSES),
      completedOrders: countOrders(['COMPLETED']),
      rating: avgRating === null ? null : Math.round(avgRating * 10) / 10,
      reviewsCount: reviewStats._count._all,
      latestOrders: latestOrders.map(toOrderResponse),
    })
  },
})
