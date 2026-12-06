import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getNextStatuses, isValidStatusTransition, orderService } from './order.service'
import { storageService } from './storage.service'

const buyer = { id: 'buyer-1', fullname: 'Buyer' }
const seller = { id: 'seller-1', fullname: 'Seller' }
const gig = {
  id: 'local-gig-1',
  title: 'Local gig',
  images: ['gig.jpg'],
  price: 80,
  daysToMake: 4,
  owner: seller,
}
const pkg = {
  id: 'local-package-1',
  tier: 'BASIC',
  title: 'Basic',
  price: 100,
  daysToMake: 2,
}

describe('orderService', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('uses the shared legal order status transitions', () => {
    expect(getNextStatuses('PENDING')).toEqual(['IN_PROGRESS', 'CANCELLED'])
    expect(getNextStatuses('IN_PROGRESS')).toEqual(['DELIVERED'])
    expect(getNextStatuses('DELIVERED')).toEqual(['COMPLETED'])
    expect(getNextStatuses('COMPLETED')).toEqual([])
    expect(getNextStatuses('CANCELLED')).toEqual([])
    expect(isValidStatusTransition('PENDING', 'IN_PROGRESS')).toBe(true)
    expect(isValidStatusTransition('PENDING', 'COMPLETED')).toBe(false)
  })

  it('queries local orders by buyer, seller, and status', async () => {
    await storageService.post('orderDB', {
      id: 'buyer-order',
      buyer,
      seller,
      status: 'PENDING',
      createdAt: 100,
    })
    await storageService.post('orderDB', {
      id: 'seller-order',
      buyer: { id: 'buyer-2' },
      seller,
      status: 'COMPLETED',
      createdAt: 200,
    })
    await storageService.post('orderDB', {
      id: 'other-order',
      buyer: { id: 'buyer-2' },
      seller: { id: 'seller-2' },
      status: 'PENDING',
      createdAt: 300,
    })

    await expect(
      orderService.query({ buyerId: buyer.id, status: 'PENDING' }),
    ).resolves.toMatchObject([{ buyer, status: 'PENDING' }])
    await expect(orderService.query({ sellerId: seller.id })).resolves.toMatchObject([
      { status: 'COMPLETED' },
      { status: 'PENDING' },
    ])
  })

  it('returns status counts and filters late orders without changing the array result', async () => {
    const lateOrder = await storageService.post('orderDB', {
      id: 'late-order',
      buyer,
      seller,
      status: 'PENDING',
      dueAt: Date.now() - 60_000,
    })
    await storageService.post('orderDB', {
      id: 'future-order',
      buyer,
      seller,
      status: 'PENDING',
      dueAt: Date.now() + 60_000,
    })
    await storageService.post('orderDB', {
      id: 'delivered-order',
      buyer,
      seller,
      status: 'DELIVERED',
      dueAt: Date.now() - 60_000,
    })

    const orders = await orderService.query({ buyerId: buyer.id })
    const lateOrders = await orderService.query({ buyerId: buyer.id, status: 'LATE' })

    expect(Array.isArray(orders)).toBe(true)
    expect(orders.counts).toEqual({
      PENDING: 2,
      IN_PROGRESS: 0,
      DELIVERED: 1,
      COMPLETED: 0,
      CANCELLED: 0,
      LATE: 1,
    })
    expect(lateOrders.map((order) => order.id)).toEqual([lateOrder.id])
    expect(lateOrders.counts).toEqual(orders.counts)
  })

  it('creates an order in local storage using local gig and package ids', async () => {
    const order = await orderService.add({ gig, buyer, pkg })
    const storedOrders = await storageService.query('orderDB')

    expect(order).toMatchObject({
      buyer,
      buyerId: buyer.id,
      seller,
      sellerId: seller.id,
      gig: { id: gig.id, title: gig.title, imgUrl: 'gig.jpg' },
      gigId: gig.id,
      package: pkg,
      packageId: pkg.id,
      price: 100,
      serviceFee: 5.5,
      total: 105.5,
      status: 'PENDING',
    })
    expect(order.id).toBeTruthy()
    expect(order.dueAt).toBeGreaterThan(order.createdAt)
    expect(storedOrders).toContainEqual(order)
  })

  it('creates an order with quantity and selected extra snapshots', async () => {
    const extra = {
      id: 'extra-1',
      title: 'Source file',
      price: 15,
      extraDays: 2,
    }
    const order = await orderService.add({
      gig: { ...gig, extras: [extra] },
      buyer,
      pkg,
      quantity: 2,
      extraIds: [extra.id],
    })

    expect(order).toMatchObject({
      quantity: 2,
      extras: [extra],
      price: 215,
      serviceFee: 11.83,
      total: 226.83,
    })
    expect(order.dueAt - order.createdAt).toBe(4 * 24 * 60 * 60 * 1000)
  })

<<<<<<< HEAD
  it('rejects quantities above the supported maximum', async () => {
    await expect(orderService.add({ gig, buyer, pkg, quantity: 101 })).rejects.toThrow(
      'quantity must be a positive integer no greater than 100',
    )
  })

=======
>>>>>>> a2264fe7adfd6213e85026cb94fd6c02f1564d99
  it('creates an order using the gig price when the gig has no package', async () => {
    const order = await orderService.add({ gig, buyer })

    expect(order).toMatchObject({
      gigId: gig.id,
      package: null,
      packageId: undefined,
      price: 80,
      serviceFee: 4.4,
      total: 84.4,
    })
  })

  it('gets an order from local storage by id', async () => {
    const savedOrder = await storageService.post('orderDB', { status: 'PENDING' })

    await expect(orderService.getById(savedOrder.id)).resolves.toEqual(savedOrder)
  })

  it('updates and saves a legal status transition locally', async () => {
    const savedOrder = await storageService.post('orderDB', { status: 'IN_PROGRESS' })

    const updatedOrder = await orderService.updateStatus(savedOrder.id, 'DELIVERED')
    const storedOrder = await storageService.get('orderDB', savedOrder.id)

    expect(updatedOrder).toMatchObject({ id: savedOrder.id, status: 'DELIVERED' })
    expect(updatedOrder.deliveredAt).toBeGreaterThan(0)
    expect(updatedOrder.updatedAt).toBe(updatedOrder.deliveredAt)
    expect(storedOrder).toEqual(updatedOrder)
  })

  it('records the start time when an order moves to in progress', async () => {
    const savedOrder = await storageService.post('orderDB', { status: 'PENDING' })

    const updatedOrder = await orderService.updateStatus(savedOrder.id, 'IN_PROGRESS')

    expect(updatedOrder.startedAt).toBeGreaterThan(0)
    expect(updatedOrder.updatedAt).toBe(updatedOrder.startedAt)
  })

  it('rejects an invalid status transition without changing local storage', async () => {
    const savedOrder = await storageService.post('orderDB', { status: 'PENDING' })

    await expect(orderService.updateStatus(savedOrder.id, 'COMPLETED')).rejects.toThrow(
      'Cannot change order status from PENDING to COMPLETED',
    )
    await expect(storageService.get('orderDB', savedOrder.id)).resolves.toEqual(savedOrder)
  })
})
