import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../api/_lib/prisma.js'
import { setNotifyUser } from '../../api/_lib/notifications.js'
import { seed } from '../../prisma/seed.js'
import { loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { clearSeededTables, createMockReq, createMockRes } from './helpers.js'
import ordersHandler from '../../api/orders/index.js'
import updateStatusHandler from '../../api/orders/[id]/status.js'
import notificationsHandler from '../../api/notifications/index.js'
import readNotificationsHandler from '../../api/notifications/read.js'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}))

const GIG_ID = toUuid('g101')
const SELLER_ID = toUuid('u101')
const BUYER_ID = toUuid('u201')
const OTHER_BUYER_ID = toUuid('u202')
const PACKAGE_ID = toUuid('g101-BASIC')
const TOKEN = 'notifications-test-token'

function signInAs(id) {
  getUser.mockImplementation(async (token) =>
    token === TOKEN
      ? {
          data: {
            user: {
              id,
              email: `${id.slice(0, 8)}@notifications.test`,
              user_metadata: { fullname: `User ${id.slice(0, 8)}` },
            },
          },
          error: null,
        }
      : { data: { user: null }, error: new Error('Invalid JWT') },
  )
}

async function callApi(handler, { method = 'GET', query = {}, body } = {}) {
  const res = createMockRes()
  const headers = { authorization: `Bearer ${TOKEN}` }
  await handler(createMockReq({ method, query, body, headers }), res)
  return res
}

async function createOrder({ buyerId = BUYER_ID, status = 'PENDING' } = {}) {
  const pkg = await prisma.package.findUnique({ where: { id: PACKAGE_ID } })
  return prisma.order.create({
    data: {
      buyerId,
      sellerId: SELLER_ID,
      gigId: GIG_ID,
      packageId: PACKAGE_ID,
      ...calcOrderTotal(Number(pkg.price)),
      status,
      dueAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    },
  })
}

beforeAll(async () => {
  await clearSeededTables(prisma)
  await seed(prisma, loadDemoGigs())
})

beforeEach(async () => {
  getUser.mockReset()
  await prisma.notification.deleteMany()
})

afterEach(() => {
  setNotifyUser(async () => {})
  vi.restoreAllMocks()
})

afterAll(async () => {
  await clearSeededTables(prisma)
  await prisma.$disconnect()
})

describe('order notifications', () => {
  it('notifies the seller about a new order', async () => {
    const notifyUser = vi.fn(async () => {})
    setNotifyUser(notifyUser)
    signInAs(BUYER_ID)

    const res = await callApi(ordersHandler, {
      method: 'POST',
      body: { gigId: GIG_ID, packageId: PACKAGE_ID },
    })

    expect(res.statusCode).toBe(201)
    const notifications = await prisma.notification.findMany({ where: { orderId: res.body.id } })
    expect(notifications).toEqual([
      expect.objectContaining({
        userId: SELLER_ID,
        actorId: BUYER_ID,
        type: 'ORDER_CREATED',
        readAt: null,
      }),
    ])
    expect(notifyUser).toHaveBeenCalledWith(SELLER_ID, 'notification')
  })

  it('notifies the buyer when the order is delivered', async () => {
    const order = await createOrder({ status: 'IN_PROGRESS' })
    signInAs(SELLER_ID)

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: { status: 'DELIVERED' },
    })

    expect(res.statusCode).toBe(200)
    const notifications = await prisma.notification.findMany({ where: { orderId: order.id } })
    expect(notifications).toEqual([
      expect.objectContaining({ userId: BUYER_ID, actorId: SELLER_ID, type: 'ORDER_DELIVERED' }),
    ])
  })

  it('lists only the notifications of the logged in user with the unread count', async () => {
    const order = await createOrder()
    const otherOrder = await createOrder({ buyerId: OTHER_BUYER_ID })
    await prisma.notification.createMany({
      data: [
        { userId: BUYER_ID, actorId: SELLER_ID, orderId: order.id, type: 'ORDER_STARTED' },
        {
          userId: BUYER_ID,
          actorId: SELLER_ID,
          orderId: order.id,
          type: 'ORDER_DELIVERED',
          readAt: new Date(),
        },
        {
          userId: OTHER_BUYER_ID,
          actorId: SELLER_ID,
          orderId: otherOrder.id,
          type: 'ORDER_STARTED',
        },
      ],
    })
    signInAs(BUYER_ID)

    const res = await callApi(notificationsHandler)

    expect(res.statusCode).toBe(200)
    expect(res.body.unreadCount).toBe(1)
    expect(res.body.notifications).toHaveLength(2)
    expect(res.body.notifications.every(({ orderId }) => orderId === order.id)).toBe(true)
    expect(res.body.notifications[0]).toEqual(
      expect.objectContaining({
        orderId: order.id,
        gigTitle: expect.any(String),
        actor: expect.objectContaining({ id: SELLER_ID, fullname: expect.any(String) }),
      }),
    )
  })

  it('marks all the notifications as read', async () => {
    const order = await createOrder()
    await prisma.notification.createMany({
      data: ['ORDER_STARTED', 'ORDER_DELIVERED'].map((type) => ({
        userId: BUYER_ID,
        actorId: SELLER_ID,
        orderId: order.id,
        type,
      })),
    })
    signInAs(BUYER_ID)

    const res = await callApi(readNotificationsHandler, { method: 'POST' })

    expect(res.statusCode).toBe(200)
    expect(await prisma.notification.count({ where: { userId: BUYER_ID, readAt: null } })).toBe(0)
    const listRes = await callApi(notificationsHandler)
    expect(listRes.body.unreadCount).toBe(0)
  })

  it('keeps the status change when the notification fails', async () => {
    const order = await createOrder()
    setNotifyUser(async () => {
      throw new Error('Realtime is down')
    })
    signInAs(SELLER_ID)

    const res = await callApi(updateStatusHandler, {
      method: 'PATCH',
      query: { id: order.id },
      body: { status: 'IN_PROGRESS' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.body.status).toBe('IN_PROGRESS')
    const savedOrder = await prisma.order.findUnique({ where: { id: order.id } })
    expect(savedOrder.status).toBe('IN_PROGRESS')
  })
})
