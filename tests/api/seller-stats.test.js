import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import statsHandler from '../../api/seller/stats.js'
import { prisma } from '../../api/_lib/prisma.js'
import { categoryService } from '../../src/services/category.service.js'
import { createMockReq, createMockRes } from './helpers.js'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}))

const VALID_TOKEN = 'valid-token'
const DAY = 24 * 60 * 60 * 1000
const createdUserIds = []

let seller
let buyer
let ordersByStatus

async function createUser({ isSeller }) {
  const id = randomUUID()
  createdUserIds.push(id)
  return prisma.user.create({
    data: { id, username: `user_${id.slice(0, 8)}`, fullname: 'Maya Cohen', isSeller },
  })
}

function signInAs(user) {
  getUser.mockImplementation(async (token) =>
    token === VALID_TOKEN
      ? { data: { user: { id: user.id, email: `${user.username}@test.com` } }, error: null }
      : { data: { user: null }, error: new Error('Invalid JWT') },
  )
}

async function getStats({ token = VALID_TOKEN } = {}) {
  const res = createMockRes()
  const headers = token ? { authorization: `Bearer ${token}` } : {}
  await statsHandler(createMockReq({ headers }), res)
  return res
}

async function createGigWithPackage(owner) {
  const category = await prisma.category.findUnique({ where: { slug: 'graphics-design' } })
  return prisma.gig.create({
    data: {
      ownerId: owner.id,
      categoryId: category.id,
      title: 'I will design your logo',
      description: '',
      images: [],
      status: 'ACTIVE',
      packages: {
        create: { tier: 'BASIC', title: 'Basic', description: '', price: 25, daysToMake: 3 },
      },
    },
    include: { packages: true },
  })
}

function createOrder(gig, { status, price, daysAgo }) {
  return prisma.order.create({
    data: {
      buyerId: buyer.id,
      sellerId: gig.ownerId,
      gigId: gig.id,
      packageId: gig.packages[0].id,
      price,
      serviceFee: 1,
      total: price + 1,
      status,
      dueAt: new Date(),
      createdAt: new Date(Date.now() - daysAgo * DAY),
    },
  })
}

beforeAll(async () => {
  await prisma.$transaction(
    categoryService.getCategories().map((category) =>
      prisma.category.upsert({
        where: { slug: category.slug },
        update: {},
        // Only the DB's columns (the category page's tagline and searches live in the front)
        create: { name: category.name, slug: category.slug },
      }),
    ),
  )
  seller = await createUser({ isSeller: true })
  buyer = await createUser({ isSeller: false })
  const gig = await createGigWithPackage(seller)

  ordersByStatus = {
    completed: [
      await createOrder(gig, { status: 'COMPLETED', price: 25.5, daysAgo: 7 }),
      await createOrder(gig, { status: 'COMPLETED', price: 40, daysAgo: 6 }),
    ],
    inProgress: await createOrder(gig, { status: 'IN_PROGRESS', price: 30, daysAgo: 5 }),
    delivered: await createOrder(gig, { status: 'DELIVERED', price: 19.99, daysAgo: 4 }),
    pending: await createOrder(gig, { status: 'PENDING', price: 60, daysAgo: 3 }),
    cancelled: await createOrder(gig, { status: 'CANCELLED', price: 100, daysAgo: 2 }),
  }

  await prisma.review.createMany({
    data: [
      { orderId: ordersByStatus.completed[0].id, rating: 5, text: 'Great', reviewerId: buyer.id },
      { orderId: ordersByStatus.completed[1].id, rating: 4, text: 'Good', reviewerId: buyer.id },
    ].map((review) => ({ ...review, gigId: gig.id })),
  })
})

beforeEach(() => {
  getUser.mockReset()
})

afterAll(async () => {
  await prisma.order.deleteMany({ where: { sellerId: { in: createdUserIds } } })
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } })
  await prisma.$disconnect()
})

describe('GET /api/seller/stats', () => {
  it('returns 401 without a token', async () => {
    signInAs(seller)

    const responses = await Promise.all([getStats({ token: null }), getStats({ token: 'expired' })])

    responses.forEach((res) => expect(res.statusCode).toBe(401))
  })

  it('returns 403 for a user who is not a seller', async () => {
    signInAs(buyer)

    const res = await getStats()

    expect(res.statusCode).toBe(403)
  })

  it('sums net income from completed orders only', async () => {
    signInAs(seller)

    const res = await getStats()

    expect(res.statusCode).toBe(200)
    expect(res.body.netIncome).toBe(65.5)
  })

  it('sums expected income from active and delivered orders', async () => {
    signInAs(seller)

    const res = await getStats()

    expect(res.body.expectedIncome).toBe(49.99)
  })

  it('counts active and completed orders', async () => {
    signInAs(seller)

    const res = await getStats()

    expect(res.body).toMatchObject({ activeOrders: 3, completedOrders: 2 })
  })

  it('returns the average rating and the five latest orders', async () => {
    signInAs(seller)

    const res = await getStats()

    expect(res.body).toMatchObject({ rating: 4.5, reviewsCount: 2 })
    expect(res.body.latestOrders.map((order) => order.id)).toEqual([
      ordersByStatus.cancelled.id,
      ordersByStatus.pending.id,
      ordersByStatus.delivered.id,
      ordersByStatus.inProgress.id,
      ordersByStatus.completed[1].id,
    ])
    expect(res.body.latestOrders[0]).toMatchObject({
      price: 100,
      status: 'CANCELLED',
      buyer: { id: buyer.id, fullname: 'Maya Cohen' },
      gig: { title: 'I will design your logo' },
    })
  })

  it('returns zeros for a seller without orders', async () => {
    const newSeller = await createUser({ isSeller: true })
    signInAs(newSeller)

    const res = await getStats()

    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({
      netIncome: 0,
      expectedIncome: 0,
      activeOrders: 0,
      completedOrders: 0,
      rating: null,
      reviewsCount: 0,
      latestOrders: [],
    })
  })
})
