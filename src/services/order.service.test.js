import { beforeEach, describe, expect, it, vi } from 'vitest'
import { httpService } from './http.service'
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
    expect(updatedOrder.completedAt).toBeGreaterThan(0)
    expect(updatedOrder.updatedAt).toBe(updatedOrder.completedAt)
    expect(storedOrder).toEqual(updatedOrder)
  })

  it('records the start time when an order moves to in progress', async () => {
    const savedOrder = await storageService.post('orderDB', { status: 'PENDING' })

    const updatedOrder = await orderService.updateStatus(savedOrder.id, 'IN_PROGRESS', 'seller')

    expect(updatedOrder.startedAt).toBeGreaterThan(0)
    expect(updatedOrder.updatedAt).toBe(updatedOrder.startedAt)
  })

  it('records the cancellation time when an order is cancelled', async () => {
    const savedOrder = await storageService.post('orderDB', { status: 'PENDING' })

    const updatedOrder = await orderService.updateStatus(savedOrder.id, 'CANCELLED', 'seller')

    expect(updatedOrder.cancelledAt).toBeGreaterThan(0)
    expect(updatedOrder.updatedAt).toBe(updatedOrder.cancelledAt)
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

    const updatedOrder = await orderService.updateStatus(savedOrder.id, 'IN_PROGRESS', 'buyer', {
      message: 'Please adjust the layout and colors.',
    })

    expect(updatedOrder).toMatchObject({
      status: 'IN_PROGRESS',
      revisionsUsed: 1,
      revisionMessage: 'Please adjust the layout and colors.',
    })
    expect(updatedOrder.revisionRequestedAt).toBeGreaterThan(0)
  })

  it('requires a message when requesting a revision', async () => {
    const savedOrder = await storageService.post('orderDB', {
      buyer,
      buyerId: buyer.id,
      package: { revisions: 2 },
      revisionsUsed: 0,
      status: 'DELIVERED',
    })

    await expect(orderService.updateStatus(savedOrder.id, 'IN_PROGRESS', 'buyer')).rejects.toThrow(
      'A message is required when requesting a revision',
    )
  })

  describe('with database ids', () => {
    const dbBuyerId = '11111111-1111-4111-8111-111111111111'
    const dbGig = { ...gig, id: '22222222-2222-4222-8222-222222222222' }
    const dbPkg = { ...pkg, id: '33333333-3333-4333-8333-333333333333' }
    const dbOrderId = '44444444-4444-4444-8444-444444444444'

    it('lists the orders from the api together with the local orders of the user', async () => {
      const dbOrder = { id: dbOrderId, buyerId: dbBuyerId, status: 'COMPLETED', createdAt: 300 }
      const get = vi.spyOn(httpService, 'get').mockResolvedValue({ orders: [dbOrder] })
      const localOrder = await storageService.post('orderDB', {
        buyerId: dbBuyerId,
        status: 'PENDING',
        createdAt: 100,
      })

      const orders = await orderService.query({ buyerId: dbBuyerId })
      const pendingOrders = await orderService.query({ buyerId: dbBuyerId, status: 'PENDING' })

      expect(get).toHaveBeenCalledWith('orders', { role: 'buyer' })
      expect(orders.map((order) => order.id)).toEqual([dbOrderId, localOrder.id])
      expect(orders.counts).toMatchObject({ PENDING: 1, COMPLETED: 1 })
      expect(pendingOrders.map((order) => order.id)).toEqual([localOrder.id])
    })

    it('asks the api for the seller orders', async () => {
      const get = vi.spyOn(httpService, 'get').mockResolvedValue({ orders: [] })

      await orderService.query({ sellerId: dbBuyerId })

      expect(get).toHaveBeenCalledWith('orders', { role: 'seller' })
    })

    it('does not call the api for a local user', async () => {
      const get = vi.spyOn(httpService, 'get')

      await orderService.query({ buyerId: buyer.id })

      expect(get).not.toHaveBeenCalled()
    })

    it('creates an order of a database gig through the api with only the ids', async () => {
      const created = { id: dbOrderId, status: 'PENDING' }
      const post = vi.spyOn(httpService, 'post').mockResolvedValue(created)

      await expect(orderService.add({ gig: dbGig, buyer, pkg: dbPkg })).resolves.toBe(created)
      expect(post).toHaveBeenCalledWith('orders', { gigId: dbGig.id, packageId: dbPkg.id })
      await expect(storageService.query('orderDB')).resolves.toEqual([])
    })

    it('gets a database order from the api', async () => {
      const dbOrder = { id: dbOrderId, status: 'PENDING' }
      const get = vi.spyOn(httpService, 'get').mockResolvedValue(dbOrder)

      await expect(orderService.getById(dbOrderId)).resolves.toMatchObject({
        ...dbOrder,
        deliveries: [],
        revisionsUsed: 0,
      })
      expect(get).toHaveBeenCalledWith(`orders/${dbOrderId}`)
    })

    it('updates the status of a database order through the api', async () => {
      const updated = { id: dbOrderId, status: 'IN_PROGRESS' }
      const patch = vi.spyOn(httpService, 'patch').mockResolvedValue(updated)

      await expect(orderService.updateStatus(dbOrderId, 'IN_PROGRESS')).resolves.toMatchObject(
        updated,
      )
      expect(patch).toHaveBeenCalledWith(`orders/${dbOrderId}/status`, { status: 'IN_PROGRESS' })
    })

    it('sends the revision message to the api', async () => {
      const patch = vi
        .spyOn(httpService, 'patch')
        .mockResolvedValue({ id: dbOrderId, status: 'IN_PROGRESS', revisionsUsed: 1 })

      await orderService.updateStatus(dbOrderId, 'IN_PROGRESS', 'buyer', {
        message: 'Please change the colors.',
      })

      expect(patch).toHaveBeenCalledWith(`orders/${dbOrderId}/status`, {
        status: 'IN_PROGRESS',
        message: 'Please change the colors.',
      })
    })

    it('creates a delivery of a database order through the api', async () => {
      const updated = { id: dbOrderId, status: 'DELIVERED', deliveries: [{ id: 'd1' }] }
      const post = vi.spyOn(httpService, 'post').mockResolvedValue(updated)
      const delivery = { message: 'The work is ready for you.', files: ['https://f.test/a.png'] }

      await expect(orderService.addDelivery(dbOrderId, delivery)).resolves.toMatchObject(updated)
      expect(post).toHaveBeenCalledWith(`orders/${dbOrderId}/deliveries`, delivery)
      await expect(storageService.query('orderDB')).resolves.toEqual([])
    })
  })
})
