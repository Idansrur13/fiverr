import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ORDER_INCLUDE } from '../../api/_lib/order-response.js'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { clearSeededTables, createMockReq, createMockRes } from './helpers.js'
import ordersHandler from '../../api/orders/index.js'
import orderHandler from '../../api/orders/[id].js'
import updateStatusHandler from '../../api/orders/[id]/status.js'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}))

const demoGigs = loadDemoGigs()
const GIG_ID = toUuid('g101')
const SELLER_ID = toUuid('u101')
const BUYER_ID = toUuid('u201')
const PACKAGE_ID = toUuid('g101-BASIC')
const TOKEN = 'orders-test-token'
const createdUserIds = new Set()

function signInAs(id) {
  getUser.mockImplementation(async (token) =>
    token === TOKEN
      ? {
          data: {
            user: {
              id,
              email: `${id.slice(0, 8)}@orders.test`,
              user_metadata: { fullname: `User ${id.slice(0, 8)}` },
            },
          },
          error: null,
        }
      : { data: { user: null }, error: new Error('Invalid JWT') },
  )
}

async function callApi(handler, { method = 'GET', query = {}, body, token = TOKEN } = {}) {
  const res = createMockRes()
  const headers = token ? { authorization: `Bearer ${token}` } : {}
  await handler(createMockReq({ method, query, body, headers }), res)
  return res
}

async function createOrder({
  buyerId = BUYER_ID,
  sellerId = SELLER_ID,
  status = 'PENDING',
  dueAt = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
} = {}) {
  const pkg = await prisma.package.findUnique({ where: { id: PACKAGE_ID } })
  const totals = calcOrderTotal(Number(pkg.price))
  const order = await prisma.order.create({
    data: {
      buyerId,
      sellerId,
      gigId: GIG_ID,
      packageId: PACKAGE_ID,
      ...totals,
      status,
      dueAt,
    },
    include: ORDER_INCLUDE,
  })
  return order
}

beforeAll(async () => {
  await clearSeededTables(prisma)
  await seed(prisma, demoGigs)
})

beforeEach(() => {
  getUser.mockReset()
  signInAs(BUYER_ID)
})

afterAll(async () => {
  await clearSeededTables(prisma)
  if (createdUserIds.size) {
    await prisma.user.deleteMany({ where: { id: { in: [...createdUserIds] } } })
  }
  await prisma.$disconnect()
})

describe('/api/orders', () => {
  it('returns 401 without a token', async () => {
    const [postRes, getRes] = await Promise.all([
      callApi(ordersHandler, {
        method: 'POST',
        body: { gigId: GIG_ID, packageId: PACKAGE_ID },
        token: null,
      }),
      callApi(ordersHandler, { token: null }),
    ])

    expect(postRes.statusCode).toBe(401)
    expect(getRes.statusCode).toBe(401)
  })

  it('creates an order with the package price, service fee and total', async () => {
    const res = await callApi(ordersHandler, {
      method: 'POST',
      body: { gigId: GIG_ID, packageId: PACKAGE_ID },
    })
    const pkg = await prisma.package.findUnique({ where: { id: PACKAGE_ID } })

    expect(res.statusCode).toBe(201)
    expect(res.body).toMatchObject({
      buyer: { id: BUYER_ID },
      seller: { id: SELLER_ID },
      gig: { id: GIG_ID, title: demoGigs.find((gig) => gig.id === 'g101').title },
      package: { id: PACKAGE_ID, tier: 'BASIC' },
      ...calcOrderTotal(Number(pkg.price)),
      status: 'PENDING',
    })
    expect(new Date(res.body.dueAt).getTime()).toBeGreaterThan(Date.now())
  })

  it('creates an order with quantity and extras and calculates the total on the server', async () => {
    const extraData = demoGigs.find((gig) => gig.id === 'g101').extras[0]
    const extraId = toUuid(extraData.id)
    const pkg = await prisma.package.findUnique({ where: { id: PACKAGE_ID } })
    const res = await callApi(ordersHandler, {
      method: 'POST',
      body: {
        gigId: GIG_ID,
        packageId: PACKAGE_ID,
        quantity: 2,
        extraIds: [extraId],
        price: 0.01,
      },
    })
    const expectedTotals = calcOrderTotal(
      { price: Number(pkg.price), daysToMake: pkg.daysToMake },
      2,
      [extraData],
    )

    expect(res.statusCode).toBe(201)
    expect(res.body).toMatchObject({
      quantity: 2,
      extras: [
        {
          id: extraId,
          title: extraData.title,
          price: extraData.price,
          extraDays: extraData.extraDays,
        },
      ],
      price: expectedTotals.price,
      serviceFee: expectedTotals.serviceFee,
      total: expectedTotals.total,
    })
    expect(new Date(res.body.dueAt).getTime()).toBeGreaterThanOrEqual(
      Date.now() + expectedTotals.daysToMake * 24 * 60 * 60 * 1000 - 1000,
    )
  })

  it('rejects quantities above the supported maximum', async () => {
    const res = await callApi(ordersHandler, {
      method: 'POST',
      body: {
        gigId: GIG_ID,
        packageId: PACKAGE_ID,
        quantity: 101,
      },
    })

    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'quantity must be a positive integer no greater than 100',
    })
  })

  it('rejects an extra from another gig', async () => {
    const foreignExtra = demoGigs.find((gig) => gig.id === 'g102').extras[0]
    const res = await callApi(ordersHandler, {
      method: 'POST',
      body: {
        gigId: GIG_ID,
        packageId: PACKAGE_ID,
        extraIds: [toUuid(foreignExtra.id)],
      },
    })

    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({ error: 'One or more extras do not belong to this gig' })
  })

  it('ignores a price sent by the client', async () => {
    const res = await callApi(ordersHandler, {
      method: 'POST',
      body: {
        gigId: GIG_ID,
        packageId: PACKAGE_ID,
        price: 0.01,
        serviceFee: 0,
        total: 0.01,
      },
    })
    const pkg = await prisma.package.findUnique({ where: { id: PACKAGE_ID } })

    expect(res.statusCode).toBe(201)
    expect(res.body.price).toBe(Number(pkg.price))
    expect(res.body.serviceFee).toBe(calcOrderTotal(Number(pkg.price)).serviceFee)
    expect(res.body.total).toBe(calcOrderTotal(Number(pkg.price)).total)
  })

  it('rejects ordering your own gig', async () => {
    signInAs(SELLER_ID)

    const res = await callApi(ordersHandler, {
      method: 'POST',
      body: { gigId: GIG_ID, packageId: PACKAGE_ID },
    })

    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({ error: 'You cannot order your own gig' })
  })

  it('lists only the orders of the logged in buyer', async () => {
    const res = await callApi(ordersHandler, { query: { role: 'buyer' } })
    const expected = await prisma.order.findMany({
      where: { buyerId: BUYER_ID },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    })

    expect(res.statusCode).toBe(200)
    expect(res.body.orders.map((order) => order.id)).toEqual(expected.map((order) => order.id))
    expect(res.body.orders.every((order) => order.buyer.id === BUYER_ID)).toBe(true)
    expect(res.body.counts).toMatchObject({
      PENDING: expect.any(Number),
      IN_PROGRESS: expect.any(Number),
      DELIVERED: expect.any(Number),
      COMPLETED: expect.any(Number),
      CANCELLED: expect.any(Number),
      LATE: expect.any(Number),
    })
  })

  it('lists only the orders of the logged in seller', async () => {
    signInAs(SELLER_ID)

    const res = await callApi(ordersHandler, { query: { role: 'seller' } })
    const expected = await prisma.order.findMany({
      where: { sellerId: SELLER_ID },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    })

    expect(res.statusCode).toBe(200)
    expect(res.body.orders.map((order) => order.id)).toEqual(expected.map((order) => order.id))
    expect(res.body.orders.every((order) => order.seller.id === SELLER_ID)).toBe(true)
  })

  it('returns the order counts by status', async () => {
    const buyerId = randomUUID()
    createdUserIds.add(buyerId)
    await prisma.user.create({
      data: { id: buyerId, username: `${buyerId}@orders.test`, fullname: 'Counts Buyer' },
    })
    signInAs(buyerId)

    await Promise.all([
      createOrder({ buyerId, status: 'PENDING', dueAt: new Date(Date.now() - 60_000) }),
      createOrder({ buyerId, status: 'IN_PROGRESS' }),
      createOrder({ buyerId, status: 'DELIVERED' }),
      createOrder({ buyerId, status: 'COMPLETED' }),
      createOrder({ buyerId, status: 'CANCELLED' }),
    ])

    const res = await callApi(ordersHandler, { query: { role: 'buyer' } })

    expect(res.statusCode).toBe(200)
    expect(res.body.counts).toEqual({
      PENDING: 1,
      IN_PROGRESS: 1,
      DELIVERED: 1,
      COMPLETED: 1,
      CANCELLED: 1,
      LATE: 1,
    })
    expect(res.body.orders).toHaveLength(5)
  })

  it('lists the late orders of the seller', async () => {
    const sellerId = randomUUID()
    createdUserIds.add(sellerId)
    await prisma.user.create({
      data: { id: sellerId, username: `${sellerId}@orders.test`, fullname: 'Late Orders Seller' },
    })
    const latePending = await createOrder({
      sellerId,
      status: 'PENDING',
      dueAt: new Date(Date.now() - 60_000),
    })
    const lateProgress = await createOrder({
      sellerId,
      status: 'IN_PROGRESS',
      dueAt: new Date(Date.now() - 60_000),
    })
    await createOrder({ sellerId, status: 'PENDING' })
    await createOrder({ sellerId, status: 'DELIVERED', dueAt: new Date(Date.now() - 60_000) })
    signInAs(sellerId)

    const res = await callApi(ordersHandler, { query: { role: 'seller', status: 'LATE' } })

    expect(res.statusCode).toBe(200)
    expect(res.body.orders.map((order) => order.id).sort()).toEqual(
      [latePending.id, lateProgress.id].sort(),
    )
    expect(res.body.counts.LATE).toBe(2)
  })

  it('returns one page of the seller orders with the counts of all of them', async () => {
    const sellerId = randomUUID()
    createdUserIds.add(sellerId)
    await prisma.user.create({
      data: { id: sellerId, username: `${sellerId}@orders.test`, fullname: 'Busy Seller' },
    })
    for (let i = 0; i < 23; i++) await createOrder({ sellerId, status: 'COMPLETED' })
    await createOrder({ sellerId, status: 'PENDING' })
    await createOrder({ sellerId, status: 'IN_PROGRESS' })
    signInAs(sellerId)

    const getPage = (page, status = 'COMPLETED') =>
      callApi(ordersHandler, { query: { role: 'seller', status, page } })
    const firstPage = await getPage('1')
    const secondPage = await getPage('2')
    const tooFar = await getPage('99')
    const active = await getPage('1', 'ACTIVE')

    expect(firstPage.body).toMatchObject({ total: 23, page: 1, pageCount: 2 })
    expect(firstPage.body.orders).toHaveLength(20)
    expect(firstPage.body.counts).toMatchObject({ COMPLETED: 23, PENDING: 1, IN_PROGRESS: 1 })
    expect(secondPage.body.orders).toHaveLength(3)
    expect(
      new Set([...firstPage.body.orders, ...secondPage.body.orders].map((order) => order.id)).size,
    ).toBe(23)
    expect(tooFar.body.page).toBe(2)
    expect(tooFar.body.orders).toEqual(secondPage.body.orders)
    expect(active.body).toMatchObject({ total: 2, page: 1, pageCount: 1 })
    expect(active.body.orders.map((order) => order.status).sort()).toEqual([
      'IN_PROGRESS',
      'PENDING',
    ])
  })

  it('returns all the orders when no page is asked for', async () => {
    signInAs(SELLER_ID)
    const total = await prisma.order.count({ where: { sellerId: SELLER_ID } })

    const res = await callApi(ordersHandler, { query: { role: 'seller' } })

    expect(res.body).toMatchObject({ total, page: 1, pageCount: 1 })
    expect(res.body.orders).toHaveLength(total)
  })

  it.each(['0', '-1', 'abc', '1.5'])('rejects the page %s', async (page) => {
    const res = await callApi(ordersHandler, { query: { role: 'seller', page } })

    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({ error: 'Invalid page' })
  })

  it('returns 403 for an order of other users', async () => {
    const order = await createOrder()
    const outsiderId = randomUUID()
    createdUserIds.add(outsiderId)
    signInAs(outsiderId)

    const res = await callApi(orderHandler, { query: { id: order.id } })

    expect(res.statusCode).toBe(403)
    expect(res.body).toEqual({ error: 'You are not allowed to view this order' })
  })

  it('lets the seller move an order to the next status', async () => {
    const order = await createOrder()
    signInAs(SELLER_ID)

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: { status: 'IN_PROGRESS' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.body.status).toBe('IN_PROGRESS')
    expect((await prisma.order.findUnique({ where: { id: order.id } })).status).toBe('IN_PROGRESS')
  })

  it('rejects an invalid status transition', async () => {
    const order = await createOrder()
    signInAs(SELLER_ID)

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: { status: 'COMPLETED' },
    })

    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'Cannot change order status from PENDING to COMPLETED',
    })
  })

  it('returns a conflict when the order status changes concurrently', async () => {
    const order = await createOrder()
    signInAs(SELLER_ID)
    const originalUpdateMany = prisma.order.updateMany
    const updateMany = vi.fn().mockResolvedValue({ count: 0 })
    prisma.order.updateMany = updateMany

    try {
      const res = await callApi(updateStatusHandler, {
        method: 'PATCH',
        query: { id: order.id },
        body: { status: 'IN_PROGRESS' },
      })

      expect(res.statusCode).toBe(409)
      expect(res.body).toEqual({ error: 'Order status changed by another request' })
      expect(updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: order.id, status: 'PENDING' } }),
      )
    } finally {
      prisma.order.updateMany = originalUpdateMany
    }
  })

  it('rejects a status change by the buyer', async () => {
    const order = await createOrder()

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: { status: 'IN_PROGRESS' },
    })

    expect(res.statusCode).toBe(403)
  })

  it.each([
    ['PENDING', 'IN_PROGRESS', 'startedAt'],
    ['IN_PROGRESS', 'DELIVERED', 'deliveredAt'],
    ['DELIVERED', 'COMPLETED', 'completedAt'],
    ['PENDING', 'CANCELLED', 'cancelledAt'],
  ])('saves the date when the order moves from %s to %s', async (from, to, dateField) => {
    const order = await createOrder({ status: from })
    signInAs(SELLER_ID)

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: { status: to },
    })
    const savedOrder = await prisma.order.findUnique({ where: { id: order.id } })

    expect(res.statusCode).toBe(200)
    expect(res.body.status).toBe(to)
    expect(res.body[dateField]).toBeTruthy()
    expect(savedOrder[dateField]).toBeInstanceOf(Date)
  })
})
