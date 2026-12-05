import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getNextStatuses, isValidStatusTransition, orderService } from './order.service'
import { storageService } from './storage.service'
import { userService } from './user.service'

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
    expect(getNextStatuses('PENDING', 'seller')).toEqual(['IN_PROGRESS', 'CANCELLED'])
    expect(getNextStatuses('IN_PROGRESS', 'seller')).toEqual([])
    expect(getNextStatuses('DELIVERED', 'seller')).toEqual([])
    expect(getNextStatuses('DELIVERED', 'buyer')).toEqual(['COMPLETED', 'IN_PROGRESS'])
    expect(getNextStatuses('PENDING', 'buyer')).toEqual([])
    expect(isValidStatusTransition('PENDING', 'IN_PROGRESS', 'seller')).toBe(true)
    expect(isValidStatusTransition('PENDING', 'COMPLETED', 'seller')).toBe(false)
    expect(isValidStatusTransition('DELIVERED', 'IN_PROGRESS', 'buyer')).toBe(true)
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

    await expect(orderService.getById(savedOrder.id)).resolves.toMatchObject({
      ...savedOrder,
      deliveries: [],
      revisionsUsed: 0,
    })
  })

  it('updates and saves a legal status transition locally', async () => {
    const savedOrder = await storageService.post('orderDB', {
      status: 'DELIVERED',
      buyer,
      package: { revisions: 1 },
    })

    const updatedOrder = await orderService.updateStatus(savedOrder.id, 'COMPLETED', 'buyer')
    const storedOrder = await storageService.get('orderDB', savedOrder.id)

    expect(updatedOrder).toMatchObject({ id: savedOrder.id, status: 'COMPLETED' })
    expect(storedOrder).toEqual(updatedOrder)
  })

  it('rejects an invalid status transition without changing local storage', async () => {
    const savedOrder = await storageService.post('orderDB', { status: 'PENDING' })

    await expect(orderService.updateStatus(savedOrder.id, 'COMPLETED')).rejects.toThrow(
      'Cannot change order status from PENDING to COMPLETED',
    )
    await expect(storageService.get('orderDB', savedOrder.id)).resolves.toEqual(savedOrder)
  })

  it('creates a delivery and changes the order to delivered', async () => {
    vi.spyOn(userService, 'getLoggedinUser').mockReturnValue(seller)
    const savedOrder = await storageService.post('orderDB', {
      seller,
      sellerId: seller.id,
      buyer,
      buyerId: buyer.id,
      package: pkg,
      status: 'IN_PROGRESS',
      deliveries: [],
    })

    const updatedOrder = await orderService.addDelivery(savedOrder.id, {
      message: 'The completed work is ready for you.',
      files: ['https://files.test/final.png'],
    })

    expect(updatedOrder.status).toBe('DELIVERED')
    expect(updatedOrder.deliveredAt).toBeTruthy()
    expect(updatedOrder.deliveries[0]).toMatchObject({
      message: 'The completed work is ready for you.',
      files: ['https://files.test/final.png'],
    })
  })

  it('increments revisions used when the buyer requests a revision', async () => {
    const savedOrder = await storageService.post('orderDB', {
      buyer,
      buyerId: buyer.id,
      package: { revisions: 2 },
      revisionsUsed: 0,
      status: 'DELIVERED',
    })

    const updatedOrder = await orderService.updateStatus(savedOrder.id, 'IN_PROGRESS', 'buyer')

    expect(updatedOrder).toMatchObject({ status: 'IN_PROGRESS', revisionsUsed: 1 })
  })
})
