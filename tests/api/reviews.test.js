import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import reviewsHandler from '../../api/reviews.js'
import orderHandler from '../../api/orders/[id].js'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { clearSeededTables, createMockReq, createMockRes } from './helpers.js'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}))

const TOKEN = 'review-test-token'
const BUYER_ID = toUuid('u201')
const OTHER_USER_ID = toUuid('u202')
const PACKAGE_ID = toUuid('g101-BASIC')
const demoGigs = loadDemoGigs()

function signInAs(id) {
  getUser.mockImplementation(async (token) =>
    token === TOKEN
      ? {
          data: {
            user: {
              id,
              email: `${id.slice(0, 8)}@reviews.test`,
              user_metadata: { fullname: `User ${id.slice(0, 8)}` },
            },
          },
          error: null,
        }
      : { data: { user: null }, error: new Error('Invalid JWT') },
  )
}

async function callApi(handler, { method = 'POST', query = {}, body, token = TOKEN } = {}) {
  const res = createMockRes()
  const headers = token ? { authorization: `Bearer ${token}` } : {}
  await handler(createMockReq({ method, query, body, headers }), res)
  return res
}

async function createOrder(status = 'COMPLETED') {
  const pkg = await prisma.package.findUnique({ where: { id: PACKAGE_ID } })
  return prisma.order.create({
    data: {
      buyerId: BUYER_ID,
      sellerId: toUuid('u101'),
      gigId: toUuid('g101'),
      packageId: PACKAGE_ID,
      ...calcOrderTotal(Number(pkg.price)),
      status,
      dueAt: new Date(Date.now() + pkg.daysToMake * 24 * 60 * 60 * 1000),
    },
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

describe('POST /api/reviews', () => {
  it('returns 401 without a token', async () => {
    const res = await callApi(reviewsHandler, {
      token: null,
      body: { orderId: '00000000-0000-4000-8000-000000000001', rating: 5, text: 'Great work!' },
    })

    expect(res.statusCode).toBe(401)
  })

  it('creates a review for a completed order of the buyer', async () => {
    const order = await createOrder()
    const res = await callApi(reviewsHandler, {
      body: { orderId: order.id, rating: 5, text: ' Excellent work and communication. ' },
    })

    expect(res.statusCode).toBe(201)
    expect(res.body).toMatchObject({
      orderId: order.id,
      gigId: order.gigId,
      reviewerId: BUYER_ID,
      by: { id: BUYER_ID },
      rating: 5,
      text: 'Excellent work and communication.',
      txt: 'Excellent work and communication.',
    })
    expect(await prisma.review.findUnique({ where: { orderId: order.id } })).toMatchObject({
      rating: 5,
      text: 'Excellent work and communication.',
    })

    const orderWithReview = await callApi(orderHandler, {
      method: 'GET',
      query: { id: order.id },
    })
    expect(orderWithReview.body.review).toMatchObject({
      id: res.body.id,
      orderId: order.id,
      txt: 'Excellent work and communication.',
      by: { id: BUYER_ID },
    })

    const gigReviews = await callApi(reviewsHandler, {
      method: 'GET',
      query: { gigId: order.gigId },
    })
    expect(gigReviews.body).toContainEqual(expect.objectContaining({ id: res.body.id }))
  })

  it('rejects a review for an order that is not completed', async () => {
    const order = await createOrder('IN_PROGRESS')
    const res = await callApi(reviewsHandler, {
      body: { orderId: order.id, rating: 5, text: 'Great work from start to finish.' },
    })

    expect(res.statusCode).toBe(400)
  })

  it('rejects a review by a user who is not the buyer', async () => {
    const order = await createOrder()
    signInAs(OTHER_USER_ID)
    const res = await callApi(reviewsHandler, {
      body: { orderId: order.id, rating: 5, text: 'Great work from start to finish.' },
    })

    expect(res.statusCode).toBe(403)
  })

  it('rejects a second review for the same order with 409', async () => {
    const order = await createOrder()
    const body = { orderId: order.id, rating: 5, text: 'Great work from start to finish.' }
    const firstRes = await callApi(reviewsHandler, { body })
    const secondRes = await callApi(reviewsHandler, { body })

    expect(firstRes.statusCode).toBe(201)
    expect(secondRes.statusCode).toBe(409)
  })

  it('rejects an invalid rating or text with 400', async () => {
    const order = await createOrder()
    const invalidRating = await callApi(reviewsHandler, {
      body: { orderId: order.id, rating: 5.5, text: 'Great work from start to finish.' },
    })
    const shortText = await callApi(reviewsHandler, {
      body: { orderId: order.id, rating: 4, text: 'Too short' },
    })
    const longText = await callApi(reviewsHandler, {
      body: { orderId: order.id, rating: 4, text: 'a'.repeat(1001) },
    })

    expect(invalidRating.statusCode).toBe(400)
    expect(shortText.statusCode).toBe(400)
    expect(longText.statusCode).toBe(400)
  })
})

describe('GET /api/reviews', () => {
  async function getReviews(query) {
    return callApi(reviewsHandler, { method: 'GET', query, token: null })
  }

  it('returns only the newest reviews up to the limit', async () => {
    const gigId = toUuid('g101')
    const allReviews = await prisma.review.findMany({
      where: { gigId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true },
    })
    expect(allReviews.length).toBeGreaterThan(2)

    const res = await getReviews({ gigId, limit: '2' })

    expect(res.statusCode).toBe(200)
    expect(res.body.map((review) => review.id)).toEqual(allReviews.slice(0, 2).map(({ id }) => id))
  })

  it('caps the limit at 100 and falls back to 50 for an invalid limit', async () => {
    const gigId = toUuid('g101')
    const findMany = vi.spyOn(prisma.review, 'findMany')

    await getReviews({ gigId, limit: '5000' })
    await getReviews({ gigId, limit: 'abc' })
    await getReviews({ gigId })

    expect(findMany.mock.calls.map(([args]) => args.take)).toEqual([100, 50, 50])
    findMany.mockRestore()
  })
})
