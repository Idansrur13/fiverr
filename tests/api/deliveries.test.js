import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ORDER_INCLUDE } from '../../api/_lib/order-response.js'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { clearSeededTables, createMockReq, createMockRes } from './helpers.js'
import orderHandler from '../../api/orders/[id].js'
import deliveryHandler from '../../api/orders/[id]/deliveries.js'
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
const TOKEN = 'deliveries-test-token'
function signInAs(id) {
  getUser.mockImplementation(async (token) =>
    token === TOKEN
      ? {
          data: {
            user: {
              id,
              email: `${id.slice(0, 8)}@deliveries.test`,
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

async function createOrder({ buyerId = BUYER_ID, status = 'PENDING' } = {}) {
  const pkg = await prisma.package.findUnique({ where: { id: PACKAGE_ID } })
  const totals = calcOrderTotal(Number(pkg.price))
  return prisma.order.create({
    data: {
      buyerId,
      sellerId: SELLER_ID,
      gigId: GIG_ID,
      packageId: PACKAGE_ID,
      ...totals,
      status,
      dueAt: new Date(Date.now() + pkg.daysToMake * 24 * 60 * 60 * 1000),
    },
    include: ORDER_INCLUDE,
  })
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
  await prisma.$disconnect()
})

describe('/api/orders/:id/deliveries', () => {
  it('lets the seller deliver an order in progress', async () => {
    const order = await createOrder({ status: 'IN_PROGRESS' })
    signInAs(SELLER_ID)

    const res = await callApi(deliveryHandler, {
      method: 'POST',
      query: { id: order.id },
      body: {
        message: 'Your finished logo files are ready for review.',
        files: ['https://files.example.test/logo.png'],
      },
    })

    expect(res.statusCode).toBe(201)
    expect(res.body.status).toBe('DELIVERED')
    expect(res.body.deliveredAt).toBeTruthy()
    expect(res.body.deliveries).toMatchObject([
      {
        message: 'Your finished logo files are ready for review.',
        files: ['https://files.example.test/logo.png'],
      },
    ])
  })

  it('rejects a delivery by the buyer', async () => {
    const order = await createOrder({ status: 'IN_PROGRESS' })

    const res = await callApi(deliveryHandler, {
      method: 'POST',
      query: { id: order.id },
      body: { message: 'Here are the finished delivery files.' },
    })

    expect(res.statusCode).toBe(403)
  })

  it('rejects a delivery of an order that is not in progress', async () => {
    const order = await createOrder({ status: 'PENDING' })
    signInAs(SELLER_ID)

    const res = await callApi(deliveryHandler, {
      method: 'POST',
      query: { id: order.id },
      body: { message: 'Here are the finished delivery files.' },
    })

    expect(res.statusCode).toBe(400)
  })

  it('lets the buyer accept the delivery and complete the order', async () => {
    const order = await createOrder({ status: 'DELIVERED' })

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: { status: 'COMPLETED' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.body.status).toBe('COMPLETED')
  })

  it('lets the buyer request a revision and counts it', async () => {
    await prisma.package.update({
      where: { id: PACKAGE_ID },
      data: { revisions: 2 },
    })
    const order = await createOrder({ status: 'DELIVERED' })

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: {
        status: 'IN_PROGRESS',
        message: 'Please adjust the layout and colors.',
      },
    })

    expect(res.statusCode).toBe(200)
    expect(res.body.status).toBe('IN_PROGRESS')
    expect(res.body.revisionsUsed).toBe(1)
    expect(res.body.revisionMessage).toBe('Please adjust the layout and colors.')
    expect(res.body.revisionRequestedAt).toBeTruthy()
  })

  it('requires a message when the buyer requests a revision', async () => {
    const order = await createOrder({ status: 'DELIVERED' })

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: { status: 'IN_PROGRESS' },
    })

    expect(res.statusCode).toBe(400)
    expect(res.body.error).toBe('A message is required when requesting a revision')
  })

  it('rejects a revision when none are left', async () => {
    await prisma.package.update({
      where: { id: PACKAGE_ID },
      data: { revisions: 0 },
    })
    const order = await createOrder({ status: 'DELIVERED' })

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: {
        status: 'IN_PROGRESS',
        message: 'Please adjust the layout and colors.',
      },
    })

    expect(res.statusCode).toBe(400)
    expect(res.body.error).toBe('No revisions remaining')
  })

  it('returns the deliveries with the order', async () => {
    const order = await createOrder({ status: 'DELIVERED' })
    const delivery = await prisma.delivery.create({
      data: {
        orderId: order.id,
        message: 'The latest completed design files are attached.',
        files: ['https://files.example.test/latest.png'],
      },
    })

    const res = await callApi(orderHandler, { query: { id: order.id } })

    expect(res.statusCode).toBe(200)
    expect(res.body.deliveries).toMatchObject([
      {
        id: delivery.id,
        message: delivery.message,
        files: delivery.files,
      },
    ])
  })
})
