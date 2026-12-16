import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { isLateOrder } from '../../shared/order-status.js'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { DEMO_SELLER_ID, loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { buildMarketData } from '../../prisma/seed-market.js'
import {
  DEMO_ORDER_DAYS_AGO,
  getDemoOrderId,
  linkDemoAccounts,
} from '../../prisma/demo-accounts.js'
import { clearSeededTables } from './helpers.js'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 17, 9)
const ACCOUNTS = { seller: 'demo_seller', buyer: 'demo_buyer' }

const demoGigs = loadDemoGigs()
const market = buildMarketData(demoGigs, { reviewScale: 0.01 })
const seededGigIds = demoGigs
  .filter(({ owner }) => owner.id === DEMO_SELLER_ID)
  .map(({ id }) => toUuid(id))
const demoOrderIds = Object.keys(DEMO_ORDER_DAYS_AGO).map(getDemoOrderId)

function createSignedUpUser(username, fullname) {
  return prisma.user.create({
    data: { id: randomUUID(), username, fullname, isSeller: false },
  })
}

function getDemoOrders() {
  return prisma.order.findMany({
    where: { id: { in: demoOrderIds } },
    omit: { updatedAt: true },
    orderBy: { id: 'asc' },
  })
}

async function getDemoState({ seller, buyer }) {
  const [gigs, sellerOrders, buyerOrders, orders, reviews, users, demoOrders] = await Promise.all([
    prisma.gig.findMany({
      where: { ownerId: seller.id },
      select: { id: true },
      orderBy: { id: 'asc' },
    }),
    prisma.order.count({ where: { sellerId: seller.id } }),
    prisma.order.count({ where: { buyerId: buyer.id } }),
    prisma.order.count(),
    prisma.review.count(),
    prisma.user.count(),
    getDemoOrders(),
  ])
  return { gigs, sellerOrders, buyerOrders, orders, reviews, users, demoOrders }
}

describe('demo accounts', () => {
  let seller
  let buyer

  beforeAll(async () => {
    await clearSeededTables(prisma)
    await seed(prisma, demoGigs, { market })
    seller = await createSignedUpUser(ACCOUNTS.seller, 'Dana Demo')
    buyer = await createSignedUpUser(ACCOUNTS.buyer, 'Ben Demo')
  })

  beforeEach(() => linkDemoAccounts(prisma, ACCOUNTS, NOW))

  afterAll(async () => {
    await clearSeededTables(prisma)
    await prisma.$disconnect()
  })

  it('gives the gigs of the seeded seller to the signed up seller', async () => {
    const gigs = await prisma.gig.findMany({ where: { id: { in: seededGigIds } } })
    const updatedSeller = await prisma.user.findUnique({ where: { id: seller.id } })

    expect(gigs).toHaveLength(seededGigIds.length)
    gigs.forEach((gig) => expect(gig.ownerId).toBe(seller.id))
    expect(updatedSeller).toMatchObject({
      isSeller: true,
      level: 'TOP_RATED',
      fullname: 'Dana Demo',
    })
  })

  it('moves every order of those gigs with them, market orders included', async () => {
    const orders = await prisma.order.findMany({ where: { gigId: { in: seededGigIds } } })
    const marketOrders = market.orders.filter(({ gigId }) => seededGigIds.includes(gigId))

    expect(marketOrders.length).toBeGreaterThan(0)
    expect(orders.length).toBeGreaterThan(marketOrders.length)
    orders.forEach((order) => expect(order.sellerId).toBe(seller.id))
  })

  it('creates demo orders in every status for the demo buyer', async () => {
    const orders = await prisma.order.findMany({
      where: { buyerId: buyer.id, sellerId: seller.id },
    })

    expect(orders.map(({ status }) => status).sort()).toEqual(
      Object.keys(DEMO_ORDER_DAYS_AGO).sort(),
    )
    orders.forEach((order) => expect(seededGigIds).toContain(order.gigId))
  })

  it('saves only the dates that match the status of each demo order', async () => {
    const orders = await getDemoOrders()
    const filledDates = Object.fromEntries(
      orders.map((order) => [
        order.status,
        ['startedAt', 'deliveredAt', 'completedAt', 'cancelledAt'].filter((field) => order[field]),
      ]),
    )

    expect(filledDates).toEqual({
      PENDING: [],
      IN_PROGRESS: ['startedAt'],
      DELIVERED: ['startedAt', 'deliveredAt'],
      COMPLETED: ['startedAt', 'deliveredAt', 'completedAt'],
      CANCELLED: ['cancelledAt'],
    })
    orders.forEach((order) => {
      const dates = [
        order.createdAt,
        ...filledDates[order.status].map((field) => order[field]),
      ].map(Number)
      expect(dates).toEqual([...dates].sort((a, b) => a - b))
      expect(dates.at(-1)).toBeLessThanOrEqual(NOW)
    })
  })

  it('sets the due date from the delivery days of the package, with no late order', async () => {
    const orders = await prisma.order.findMany({
      where: { id: { in: demoOrderIds } },
      include: { package: true },
    })

    orders.forEach((order) => {
      const deliveryTime = order.package.daysToMake * DAY
      expect(order.dueAt.getTime()).toBe(order.createdAt.getTime() + deliveryTime)
      expect(isLateOrder(order, NOW)).toBe(false)
    })
  })

  it('gives the same result when run again', async () => {
    const stateAfterFirstRun = await getDemoState({ seller, buyer })

    await linkDemoAccounts(prisma, ACCOUNTS, NOW)

    expect(await getDemoState({ seller, buyer })).toEqual(stateAfterFirstRun)
  })

  it('gives the same result when run again after the seed', async () => {
    const stateAfterFirstRun = await getDemoState({ seller, buyer })

    await seed(prisma, demoGigs, { market })
    await linkDemoAccounts(prisma, ACCOUNTS, NOW)

    expect(await getDemoState({ seller, buyer })).toEqual(stateAfterFirstRun)
  })

  it('puts a demo order that moved on back to its first state', async () => {
    const stateAfterFirstRun = await getDemoState({ seller, buyer })
    const order = stateAfterFirstRun.demoOrders.find(({ status }) => status === 'PENDING')
    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'COMPLETED', startedAt: new Date(), completedAt: new Date() },
    })
    await prisma.review.create({
      data: {
        orderId: order.id,
        gigId: order.gigId,
        reviewerId: buyer.id,
        rating: 5,
        text: 'Great work, thank you',
      },
    })

    await linkDemoAccounts(prisma, ACCOUNTS, NOW)

    expect(await getDemoState({ seller, buyer })).toEqual(stateAfterFirstRun)
  })

  it('keeps the saved gigs of the demo buyer', async () => {
    const wishlistItem = { userId: buyer.id, gigId: seededGigIds[0] }
    await prisma.wishlistItem.create({ data: wishlistItem })

    await seed(prisma, demoGigs, { market })
    await linkDemoAccounts(prisma, ACCOUNTS, NOW)

    expect(await prisma.wishlistItem.findMany({ where: { userId: buyer.id } })).toEqual([
      expect.objectContaining(wishlistItem),
    ])
  })

  it('moves the demo data when another seller is chosen', async () => {
    const otherSeller = await createSignedUpUser('other_seller', 'Omer Other')

    await linkDemoAccounts(prisma, { ...ACCOUNTS, seller: 'other_seller' }, NOW)

    expect(await prisma.gig.count({ where: { ownerId: otherSeller.id } })).toBe(seededGigIds.length)
    expect(await prisma.gig.count({ where: { ownerId: seller.id } })).toBe(0)
    expect(await prisma.order.count({ where: { sellerId: seller.id } })).toBe(0)
  })

  it('asks to sign up first when the user does not exist', async () => {
    await expect(
      linkDemoAccounts(prisma, { seller: 'nobody_here', buyer: ACCOUNTS.buyer }),
    ).rejects.toThrow('Join on the site with this account and sign in once')
  })

  it('rejects a missing username and the same username twice', async () => {
    await expect(linkDemoAccounts(prisma, { seller: ACCOUNTS.seller })).rejects.toThrow(
      'Give two different usernames',
    )
    await expect(
      linkDemoAccounts(prisma, { seller: ACCOUNTS.seller, buyer: ACCOUNTS.seller }),
    ).rejects.toThrow('Give two different usernames')
  })
})
