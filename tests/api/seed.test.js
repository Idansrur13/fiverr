import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { buildSeedData, loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { buildMarketData } from '../../prisma/seed-market.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { clearSeededTables } from './helpers.js'

const demoGigs = loadDemoGigs()
const demoReviews = demoGigs.flatMap((gig) => gig.reviews)
const sellerIds = [...new Set(demoGigs.map((gig) => gig.owner.id))]

async function countRows() {
  const [users, gigs, packages, extras, orders, reviews, categories] = await Promise.all([
    prisma.user.count(),
    prisma.gig.count(),
    prisma.package.count(),
    prisma.gigExtra.count(),
    prisma.order.count(),
    prisma.review.count(),
    prisma.category.count(),
  ])
  return { users, gigs, packages, extras, orders, reviews, categories }
}

afterAll(async () => {
  await clearSeededTables(prisma)
  await prisma.$disconnect()
})

describe('buildSeedData', () => {
  it('creates all package tiers for demo gigs without package definitions', () => {
    const demoGig = { ...demoGigs[0], packages: undefined }
    const { packages } = buildSeedData([demoGig])

    expect(packages).toHaveLength(3)
    expect(packages.map(({ tier }) => tier)).toEqual(['BASIC', 'STANDARD', 'PREMIUM'])
    packages.forEach((pkg) => {
      expect(pkg.gigId).toBe(toUuid(demoGig.id))
      expect(pkg.features.length).toBeGreaterThan(0)
    })
  })

  it('keeps a seller as a seller when they also review another gig', () => {
    const sellerGig = demoGigs[0]
    const otherGig = demoGigs.find((gig) => gig.owner.id !== sellerGig.owner.id)
    const review = { ...otherGig.reviews[0], by: { ...sellerGig.owner, country: 'Israel' } }

    const { users } = buildSeedData([{ ...otherGig, reviews: [review] }, sellerGig])
    const seller = users.find((user) => user.username === sellerGig.owner.id)

    expect(seller).toMatchObject({
      isSeller: true,
      level: sellerGig.owner.level,
      country: 'Israel',
    })
  })
})

describe('prisma seed', () => {
  beforeAll(async () => {
    await clearSeededTables(prisma)
    await seed(prisma, demoGigs)
  })

  it('creates a user for every seller in the demo data', async () => {
    const sellers = await prisma.user.findMany({ where: { username: { in: sellerIds } } })

    expect(sellers).toHaveLength(sellerIds.length)
    sellers.forEach((seller) => {
      const demoOwner = demoGigs.find((gig) => gig.owner.id === seller.username).owner
      expect(seller).toMatchObject({
        isSeller: true,
        fullname: demoOwner.fullname,
        level: demoOwner.level,
      })
    })
  })

  it('creates every demo gig linked to its category', async () => {
    const gigs = await prisma.gig.findMany({ include: { category: true, owner: true } })

    expect(gigs).toHaveLength(demoGigs.length)
    demoGigs.forEach((demoGig) => {
      const gig = gigs.find(({ id }) => id === toUuid(demoGig.id))
      expect(gig).toMatchObject({ title: demoGig.title, status: demoGig.status })
      expect(gig.category.slug).toBe(demoGig.category)
      expect(gig.owner.username).toBe(demoGig.owner.id)
    })
  })

  it('creates three packages with features for every gig', async () => {
    const gigs = await prisma.gig.findMany({ include: { packages: true } })

    gigs.forEach((gig) => {
      const demoGig = demoGigs.find(({ id }) => toUuid(id) === gig.id)
      const priceByTier = Object.fromEntries(gig.packages.map((pkg) => [pkg.tier, +pkg.price]))

      expect(gig.packages).toHaveLength(3)
      expect(priceByTier).toEqual({
        BASIC: demoGig.price,
        STANDARD: demoGig.price * 2,
        PREMIUM: demoGig.price * 3,
      })
      gig.packages.forEach((pkg) => expect(pkg.features.length).toBeGreaterThan(0))
    })
  })

  it('creates demo extras linked to their gigs', async () => {
    const extras = await prisma.gigExtra.findMany({ include: { gig: true } })
    const expectedExtras = demoGigs.flatMap((gig) => gig.extras || [])

    expect(extras).toHaveLength(expectedExtras.length)
    expectedExtras.forEach((expected) => {
      const saved = extras.find(({ id }) => id === toUuid(expected.id))
      expect(saved).toMatchObject({
        gigId: toUuid(expected.id.split('-extra-')[0]),
        title: expected.title,
        extraDays: expected.extraDays,
      })
      expect(Number(saved.price)).toBe(expected.price)
    })
  })

  it('creates reviews with a completed order', async () => {
    const reviews = await prisma.review.findMany({ include: { order: true } })

    expect(reviews).toHaveLength(demoReviews.length)
    reviews.forEach((review) => {
      expect(review.order.status).toBe('COMPLETED')
      expect(review.order.gigId).toBe(review.gigId)
      expect(review.order.buyerId).toBe(review.reviewerId)
      expect(review.order.createdAt.getTime()).toBeLessThan(review.createdAt.getTime())
    })
  })

  it('dates every order after its gig was created and before its delivery', async () => {
    const orders = await prisma.order.findMany({ include: { gig: true } })

    expect(orders).toHaveLength(demoReviews.length)
    orders.forEach((order) => {
      expect(order.createdAt.getTime()).toBeGreaterThanOrEqual(order.gig.createdAt.getTime())
      expect(order.createdAt.getTime()).toBeLessThan(order.deliveredAt.getTime())
      expect(order.startedAt).toEqual(order.createdAt)
      expect(order.deliveredAt.getTime()).toBeLessThan(order.completedAt.getTime())
      expect(order.deliveredAt.getTime()).toBeLessThanOrEqual(order.dueAt.getTime())
    })
  })

  it('updates the existing rows instead of creating duplicates when run again', async () => {
    const countsAfterFirstRun = await countRows()
    const [firstGig, ...otherGigs] = demoGigs

    await seed(prisma, [{ ...firstGig, title: 'An updated demo title' }, ...otherGigs])

    expect(await countRows()).toEqual(countsAfterFirstRun)
    const gig = await prisma.gig.findUnique({ where: { id: toUuid(firstGig.id) } })
    expect(gig.title).toBe('An updated demo title')
  })
})

describe('prisma seed with existing market data', () => {
  const REAL_USER_ID = '7b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d'
  const newMarket = buildMarketData(demoGigs, { reviewScale: 0.02 })
  const biggerMarket = buildMarketData(demoGigs, { reviewScale: 0.04 })
  const oldMarket = {
    ...biggerMarket,
    reviews: biggerMarket.reviews.map((review) => ({ ...review, rating: 5, text: 'Old review' })),
  }
  const byId = (a, b) => a.id.localeCompare(b.id)

  beforeEach(async () => {
    await clearSeededTables(prisma)
    await seed(prisma, demoGigs, { market: oldMarket })
    await prisma.user.create({
      data: { id: REAL_USER_ID, username: 'real_user', fullname: 'Real User', isSeller: true },
    })
  })

  function getGigData(gigId) {
    return prisma.gig.findUnique({
      where: { id: gigId },
      include: {
        packages: { orderBy: { id: 'asc' } },
        orders: { orderBy: { id: 'asc' }, include: { review: true } },
      },
    })
  }

  it("replaces the market reviews on a second run and keeps real users' orders", async () => {
    const pkg = await prisma.package.findUnique({ where: { id: toUuid('g101-BASIC') } })
    const realOrder = await prisma.order.create({
      data: {
        buyerId: REAL_USER_ID,
        sellerId: toUuid('u101'),
        gigId: toUuid('g101'),
        packageId: pkg.id,
        ...calcOrderTotal(Number(pkg.price)),
        status: 'COMPLETED',
        dueAt: new Date(),
        review: {
          create: {
            gigId: toUuid('g101'),
            reviewerId: REAL_USER_ID,
            rating: 2,
            text: 'A real review',
          },
        },
      },
      include: { review: true },
    })

    await seed(prisma, demoGigs, { market: newMarket })

    const demoReviewIds = demoReviews.map(({ id }) => toUuid(id))
    const marketReviews = await prisma.review.findMany({
      where: { id: { notIn: [...demoReviewIds, realOrder.review.id] } },
      select: { id: true, rating: true, text: true },
    })
    const expectedReviews = newMarket.reviews.map(({ id, rating, text }) => ({ id, rating, text }))
    expect(marketReviews.sort(byId)).toEqual(expectedReviews.sort(byId))
    expect(await prisma.order.count()).toBe(demoReviews.length + newMarket.orders.length + 1)
    expect(
      await prisma.order.findUnique({ where: { id: realOrder.id }, include: { review: true } }),
    ).toEqual(realOrder)
  })

  it('does not change the gigs, orders and reviews that moved to a real user', async () => {
    const marketGigId = newMarket.gigs.find(({ id }) =>
      newMarket.orders.some(({ gigId }) => gigId === id),
    ).id
    const movedGigIds = [toUuid('g101'), marketGigId]
    await prisma.gig.updateMany({
      where: { id: { in: movedGigIds } },
      data: { ownerId: REAL_USER_ID, title: 'My own title' },
    })
    await prisma.order.updateMany({
      where: { gigId: { in: movedGigIds } },
      data: { sellerId: REAL_USER_ID },
    })
    const gigsBefore = await Promise.all(movedGigIds.map(getGigData))

    await seed(prisma, demoGigs, { market: newMarket })

    expect(await Promise.all(movedGigIds.map(getGigData))).toEqual(gigsBefore)
  })

  it('does not change the orders a real buyer took over', async () => {
    const movedOrderIds = [toUuid(`order-${demoReviews[0].id}`), newMarket.orders[0].id]
    await prisma.order.updateMany({
      where: { id: { in: movedOrderIds } },
      data: { buyerId: REAL_USER_ID },
    })
    await prisma.review.updateMany({
      where: { orderId: { in: movedOrderIds } },
      data: { reviewerId: REAL_USER_ID },
    })
    const getOrders = () =>
      prisma.order.findMany({
        where: { id: { in: movedOrderIds } },
        include: { review: true },
        orderBy: { id: 'asc' },
      })
    const ordersBefore = await getOrders()

    await seed(prisma, demoGigs, { market: newMarket })

    expect(ordersBefore).toHaveLength(2)
    expect(await getOrders()).toEqual(ordersBefore)
  })
})
