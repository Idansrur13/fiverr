import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { roundRating } from '../../api/_lib/gig-ratings.js'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { buildSeedData, loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { buildMarketData, loadMarketBank } from '../../prisma/seed-market.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { clearSeededTables } from './helpers.js'

const demoGigs = loadDemoGigs()
const market = buildMarketData(demoGigs)
const demoData = buildSeedData(demoGigs)

function getReviewsByGig(reviews) {
  const reviewsByGig = new Map()
  reviews.forEach((review) => {
    reviewsByGig.set(review.gigId, [...(reviewsByGig.get(review.gigId) || []), review])
  })
  return reviewsByGig
}

function getRatingStats() {
  const reviewsByGig = getReviewsByGig([...demoData.reviews, ...market.reviews])
  return [...reviewsByGig.values()].map((reviews) => {
    const avg = reviews.reduce((total, { rating }) => total + rating, 0) / reviews.length
    return { avg, shownRating: roundRating(avg), count: reviews.length }
  })
}

describe('buildMarketData', () => {
  it('builds at least 20 gigs per category', () => {
    const gigsByCategory = {}
    ;[
      ...demoGigs.map((gig) => gig.category),
      ...market.gigs.map((gig) => gig.categorySlug),
    ].forEach((slug) => {
      gigsByCategory[slug] = (gigsByCategory[slug] || 0) + 1
    })

    expect(Object.keys(gigsByCategory)).toHaveLength(8)
    Object.values(gigsByCategory).forEach((count) => {
      expect(count).toBeGreaterThanOrEqual(20)
      expect(count).toBeLessThanOrEqual(30)
    })
  })

  it('gives some gigs more than 1,000 reviews', () => {
    const counts = [...getReviewsByGig(market.reviews).values()].map((reviews) => reviews.length)

    expect(counts.filter((count) => count > 1000).length).toBeGreaterThanOrEqual(8)
    expect(counts.filter((count) => count >= 10 && count <= 500).length).toBeGreaterThan(
      counts.length / 2,
    )
  })

  it('every review has a completed order of the same gig and buyer', () => {
    const orderById = new Map(market.orders.map((order) => [order.id, order]))

    expect(new Set(market.reviews.map((review) => review.orderId)).size).toBe(market.reviews.length)
    market.reviews.forEach((review) => {
      const order = orderById.get(review.orderId)
      expect(order).toMatchObject({
        status: 'COMPLETED',
        gigId: review.gigId,
        buyerId: review.reviewerId,
      })
      expect(order.createdAt.getTime()).toBeLessThan(order.deliveredAt.getTime())
      expect(order.deliveredAt.getTime()).toBeLessThan(review.createdAt.getTime())
      expect(order.startedAt).toEqual(order.createdAt)
      expect(order.completedAt).toEqual(review.createdAt)
    })
  })

  it('builds the same ids on every run', () => {
    const secondRun = buildMarketData(demoGigs)
    const getIds = (data) =>
      ['users', 'gigs', 'packages', 'orders', 'reviews'].map((key) => data[key].map(({ id }) => id))

    expect(getIds(secondRun)).toEqual(getIds(market))
    expect(secondRun.reviews.map(({ rating, text }) => `${rating} ${text}`)).toEqual(
      market.reviews.map(({ rating, text }) => `${rating} ${text}`),
    )
  })

  it('spreads the gig ratings between 4.0 and 5.0', () => {
    const stats = getRatingStats()
    const usualStats = stats.filter(({ shownRating }) => shownRating >= 4.5 && shownRating <= 4.9)

    stats.forEach(({ avg }) => {
      expect(avg).toBeGreaterThanOrEqual(4)
      expect(avg).toBeLessThanOrEqual(5)
    })
    expect(usualStats.length).toBeGreaterThan(stats.length * 0.6)
    expect(stats.some(({ avg }) => avg < 4.3)).toBe(true)
    expect(new Set(stats.map(({ shownRating }) => shownRating)).size).toBeGreaterThanOrEqual(8)
  })

  it('gives a 5.0 average only to gigs with few reviews', () => {
    const stats = getRatingStats()
    const perfectStats = stats.filter(({ shownRating }) => shownRating === 5)

    expect(perfectStats.length).toBeGreaterThan(0)
    expect(perfectStats.length).toBeLessThanOrEqual(stats.length * 0.05)
    perfectStats.forEach(({ count }) => expect(count).toBeLessThan(10))
  })

  it('adds a few 1 and 2 star reviews with a text that fits the rating', () => {
    const bank = loadMarketBank()
    const lowReviews = market.reviews.filter(({ rating }) => rating <= 2)

    expect(new Set(market.reviews.map(({ rating }) => rating))).toEqual(new Set([1, 2, 3, 4, 5]))
    expect(lowReviews.length).toBeLessThan(market.reviews.length * 0.05)
    lowReviews.forEach(({ rating, text }) => {
      expect(bank.reviews[rating].some((sentence) => text.startsWith(sentence))).toBe(true)
    })
  })

  it('leaves a few of the newest gigs without reviews', () => {
    const ratedGigIds = new Set(market.reviews.map(({ gigId }) => gigId))
    const unratedGigs = market.gigs.filter(({ id }) => !ratedGigIds.has(id))
    const newestGigs = [...market.gigs].sort((a, b) => b.createdAt - a.createdAt)

    expect(unratedGigs.length).toBeGreaterThan(0)
    expect(unratedGigs.length).toBeLessThan(market.gigs.length * 0.1)
    expect(new Set(unratedGigs)).toEqual(new Set(newestGigs.slice(0, unratedGigs.length)))
  })

  it('builds 30 to 40 sellers and about 150 buyers with a name, photo and country', () => {
    const demoSellerIds = new Set(demoGigs.map((gig) => gig.owner.id))
    const sellers = market.users.filter((user) => user.isSeller)
    const buyers = market.users.filter((user) => !user.isSeller)

    expect(sellers.length + demoSellerIds.size).toBeGreaterThanOrEqual(30)
    expect(sellers.length + demoSellerIds.size).toBeLessThanOrEqual(40)
    expect(buyers).toHaveLength(150)
    expect(new Set(sellers.map(({ level }) => level)).size).toBe(4)
    market.users.forEach((user) => {
      expect(user.fullname).toMatch(/^\S+ \S+$/)
      expect(user.imgUrl).toMatch(/^https:\/\//)
      expect(user.country).toBeTruthy()
      expect(user.languages.length).toBeGreaterThan(0)
    })
    sellers.forEach((seller) => expect(seller.about).toContain(seller.fullname.split(' ')[0]))
    expect(new Set(market.users.map(({ username }) => username)).size).toBe(market.users.length)
  })
})

describe('seed with the market data', () => {
  const smallMarket = buildMarketData(demoGigs, { reviewScale: 0.02 })
  const realUserId = '7b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d'

  beforeAll(async () => {
    await clearSeededTables(prisma)
  })

  afterAll(async () => {
    await clearSeededTables(prisma)
    await prisma.$disconnect()
  })

  it('adds the market rows once and keeps real users and their orders', async () => {
    await seed(prisma, demoGigs, { market: smallMarket })
    await prisma.user.create({
      data: { id: realUserId, username: 'real_user', fullname: 'Real User' },
    })
    const pkg = await prisma.package.findUnique({ where: { id: toUuid('g101-BASIC') } })
    const realOrder = await prisma.order.create({
      data: {
        buyerId: realUserId,
        sellerId: toUuid('u101'),
        gigId: toUuid('g101'),
        packageId: pkg.id,
        ...calcOrderTotal(Number(pkg.price)),
        dueAt: new Date(),
      },
    })
    const countRows = () =>
      Promise.all([
        prisma.user.count(),
        prisma.gig.count(),
        prisma.package.count(),
        prisma.order.count(),
        prisma.review.count(),
      ])
    const countsBefore = await countRows()

    await seed(prisma, demoGigs, { market: smallMarket })

    expect(await countRows()).toEqual(countsBefore)
    expect(countsBefore).toEqual([
      demoData.users.length + smallMarket.users.length + 1,
      demoGigs.length + smallMarket.gigs.length,
      demoData.packages.length + smallMarket.packages.length,
      demoData.orders.length + smallMarket.orders.length + 1,
      demoData.reviews.length + smallMarket.reviews.length,
    ])
    expect(await prisma.order.findUnique({ where: { id: realOrder.id } })).not.toBeNull()
  })

  it('renames a market user whose username a real user already has', async () => {
    await clearSeededTables(prisma)
    const [firstBuyer] = smallMarket.users
    await prisma.user.create({
      data: { id: realUserId, username: firstBuyer.username, fullname: 'Real User' },
    })

    await seed(prisma, demoGigs, { market: smallMarket })

    const marketUser = await prisma.user.findUnique({ where: { id: firstBuyer.id } })
    expect(marketUser.username).toBe(`${firstBuyer.username}_${firstBuyer.id.slice(0, 6)}`)
    expect(await prisma.review.count()).toBe(demoData.reviews.length + smallMarket.reviews.length)
  })
})
