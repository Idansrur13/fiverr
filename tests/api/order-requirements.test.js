import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { ORDER_INCLUDE } from '../../api/_lib/order-response.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { createMockReq, createMockRes } from './helpers.js'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}))

const BUYER_ID = randomUUID()
const SELLER_ID = randomUUID()
const CATEGORY_ID = randomUUID()
const GIG_ID = randomUUID()
const PACKAGE_ID = randomUUID()
const TOKEN = 'requirements-test-token'
let prisma
let requirementsHandler
let updateStatusHandler

function signInAs(id) {
  getUser.mockImplementation(async (token) =>
    token === TOKEN
      ? {
          data: {
            user: {
              id,
              email: `${id.slice(0, 8)}@requirements.test`,
              user_metadata: { fullname: `User ${id.slice(0, 8)}` },
            },
          },
          error: null,
        }
      : { data: { user: null }, error: new Error('Invalid JWT') },
  )
}

async function callApi(handler, { method = 'PUT', id, body } = {}) {
  const res = createMockRes()
  await handler(
    createMockReq({
      method,
      query: { id },
      body,
      headers: { authorization: `Bearer ${TOKEN}` },
    }),
    res,
  )
  return res
}

async function createOrder() {
  const pkg = await prisma.package.findUnique({ where: { id: PACKAGE_ID } })
  return prisma.order.create({
    data: {
      buyerId: BUYER_ID,
      sellerId: SELLER_ID,
      gigId: GIG_ID,
      packageId: PACKAGE_ID,
      ...calcOrderTotal(Number(pkg.price)),
      status: 'PENDING',
      dueAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    },
    include: ORDER_INCLUDE,
  })
}

beforeAll(async () => {
  vi.resetModules()
  if (globalThis.prisma) {
    await globalThis.prisma.$disconnect()
    delete globalThis.prisma
  }
  ;[{ prisma }, { default: requirementsHandler }, { default: updateStatusHandler }] =
    await Promise.all([
      import('../../api/_lib/prisma.js'),
      import('../../api/orders/[id]/requirements.js'),
      import('../../api/orders/[id]/status.js'),
    ])
  await prisma.$connect()
  await prisma.user.createMany({
    data: [
      {
        id: BUYER_ID,
        username: `requirements-buyer-${BUYER_ID}`,
        fullname: 'Requirements Buyer',
        languages: [],
      },
      {
        id: SELLER_ID,
        username: `requirements-seller-${SELLER_ID}`,
        fullname: 'Requirements Seller',
        isSeller: true,
        languages: [],
      },
    ],
  })
  await prisma.category.create({
    data: { id: CATEGORY_ID, name: 'Requirements test', slug: `requirements-${CATEGORY_ID}` },
  })
  await prisma.gig.create({
    data: {
      id: GIG_ID,
      ownerId: SELLER_ID,
      categoryId: CATEGORY_ID,
      title: 'Requirements test gig',
      description: 'Gig fixture for order requirement tests',
      images: [],
      tags: [],
      status: 'ACTIVE',
    },
  })
  await prisma.package.create({
    data: {
      id: PACKAGE_ID,
      gigId: GIG_ID,
      tier: 'BASIC',
      title: 'Requirements test package',
      description: 'Package fixture for order requirement tests',
      price: 100,
      daysToMake: 5,
      features: [],
    },
  })
})

beforeEach(() => {
  getUser.mockReset()
  signInAs(BUYER_ID)
})

afterAll(async () => {
  await prisma.review.deleteMany({ where: { gigId: GIG_ID } })
  await prisma.order.deleteMany({ where: { gigId: GIG_ID } })
  await prisma.package.deleteMany({ where: { id: PACKAGE_ID } })
  await prisma.gig.deleteMany({ where: { id: GIG_ID } })
  await prisma.user.deleteMany({ where: { id: { in: [BUYER_ID, SELLER_ID] } } })
  await prisma.category.deleteMany({ where: { id: CATEGORY_ID } })
  await prisma.$disconnect()
})

describe('order requirements API', () => {
  it('lets the buyer send the requirements of a pending order', async () => {
    const order = await createOrder()
    const body = {
      text: 'Please use the attached reference for the design.',
      files: ['https://files.test/reference.pdf'],
    }

    const res = await callApi(requirementsHandler, { id: order.id, body })

    expect(res.statusCode).toBe(200)
    expect(res.body).toMatchObject({
      requirements: body.text,
      requirementFiles: body.files,
      requirementsAt: expect.any(Date),
    })
    expect((await prisma.order.findUnique({ where: { id: order.id } })).requirements).toBe(
      body.text,
    )
  })

  it('rejects requirements from the seller', async () => {
    const order = await createOrder()
    signInAs(SELLER_ID)

    const res = await callApi(requirementsHandler, {
      id: order.id,
      body: { text: 'Please use the attached reference.', files: [] },
    })

    expect(res.statusCode).toBe(403)
  })

  it('rejects sending the requirements twice', async () => {
    const order = await createOrder()
    const body = { text: 'Please use the attached reference.', files: [] }
    const firstRes = await callApi(requirementsHandler, { id: order.id, body })
    const secondRes = await callApi(requirementsHandler, { id: order.id, body })

    expect(firstRes.statusCode).toBe(200)
    expect(secondRes.statusCode).toBe(409)
  })

  it('does not start an order before the requirements are sent', async () => {
    const order = await createOrder()
    signInAs(SELLER_ID)

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      id: order.id,
      body: { status: 'IN_PROGRESS' },
    })

    expect(res.statusCode).toBe(400)
    expect((await prisma.order.findUnique({ where: { id: order.id } })).status).toBe('PENDING')
  })
})
