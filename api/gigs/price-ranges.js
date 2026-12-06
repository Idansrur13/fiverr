import { createHandler } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { buildGigWhere } from '../_lib/gig-filter.js'

// GET /api/gigs/price-ranges – Explore's Budget panel: Value / Mid-range / High-end from the
// starting prices of the results, like fiverr.com. The same filter as GET /api/gigs, without
// the price limits; the different prices are split into thirds.
// Fewer than 3 different prices → null (the panel then shows only Custom).
export default createHandler({
  async GET(req, res) {
    const where = {
      ...buildGigWhere({ ...req.query, minPrice: '', maxPrice: '' }),
      status: 'ACTIVE',
    }
    const basicPackages = await prisma.package.findMany({
      where: { tier: 'BASIC', gig: where },
      select: { price: true },
    })
    return res.status(200).json(getPriceRanges(basicPackages.map((pkg) => Number(pkg.price))))
  },
})

export function getPriceRanges(prices) {
  const uniquePrices = [...new Set(prices.map((price) => Math.round(price)))].sort((a, b) => a - b)
  if (uniquePrices.length < 3) return null
  const thirdIdx = Math.floor(uniquePrices.length / 3)
  return {
    lowMax: uniquePrices[thirdIdx],
    highMin: uniquePrices[Math.min(thirdIdx * 2, uniquePrices.length - 1)],
  }
}
