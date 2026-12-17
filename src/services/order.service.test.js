import { beforeEach, describe, expect, it, vi } from 'vitest'
import { httpService } from './http.service'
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

  it('splits the local orders into pages', async () => {
    const localOrders = Array.from({ length: 25 }, (_, idx) => ({
      id: `order-${idx}`,
      seller,
      status: idx < 22 ? 'PENDING' : 'COMPLETED',
      createdAt: idx,
    }))
    localStorage.setItem('orderDB', JSON.stringify(localOrders))

    const orders = await orderService.query({ sellerId: seller.id, status: 'ACTIVE', page: 2 })

    expect(orders.map((order) => order.id)).toEqual(['order-1', 'order-0'])
    expect(orders).toMatchObject({ page: 2, pageCount: 2 })
    expect(orders.counts).toMatchObject({ PENDING: 22, COMPLETED: 3 })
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

  it('rejects quantities above the supported maximum', async () => {
    await expect(orderService.add({ gig, buyer, pkg, quantity: 101 })).rejects.toThrow(
      'quantity must be a positive integer no greater than 100',
    )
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

    it('asks the api for one page of the orders', async () => {
      const counts = { COMPLETED: 45 }
      const get = vi.spyOn(httpService, 'get').mockResolvedValue({
        orders: [{ id: dbOrderId, status: 'COMPLETED' }],
        counts,
        total: 45,
        page: 2,
        pageCount: 3,
      })

      const orders = await orderService.query({
        sellerId: dbBuyerId,
        status: 'COMPLETED',
        page: 2,
      })

      expect(get).toHaveBeenCalledWith('orders', { role: 'seller', status: 'COMPLETED', page: 2 })
      expect(orders).toEqual([{ id: dbOrderId, status: 'COMPLETED' }])
      expect(orders).toMatchObject({ counts, page: 2, pageCount: 3 })
    })

    it('does not call the api for a local user', async () => {
      const get = vi.spyOn(httpService, 'get')

      await orderService.query({ buyerId: buyer.id })

      expect(get).not.toHaveBeenCalled()
    })

    it('creates an order of a database gig through the api with ids and a quantity, no prices', async () => {
      const created = { id: dbOrderId, status: 'PENDING' }
      const post = vi.spyOn(httpService, 'post').mockResolvedValue(created)

      await expect(orderService.add({ gig: dbGig, buyer, pkg: dbPkg })).resolves.toBe(created)
      expect(post).toHaveBeenCalledWith('orders', {
        gigId: dbGig.id,
        packageId: dbPkg.id,
        quantity: 1,
        extraIds: [],
      })
      await expect(storageService.query('orderDB')).resolves.toEqual([])
    })

    it('sends the quantity and the extra ids of a database gig order to the api', async () => {
      const post = vi.spyOn(httpService, 'post').mockResolvedValue({ id: dbOrderId })
      const extraId = '33333333-3333-4333-8333-333333333333'

      await orderService.add({ gig: dbGig, buyer, pkg: dbPkg, quantity: 2, extraIds: [extraId] })

      expect(post).toHaveBeenCalledWith('orders', {
        gigId: dbGig.id,
        packageId: dbPkg.id,
        quantity: 2,
        extraIds: [extraId],
      })
    })

    it('gets a database order from the api', async () => {
      const dbOrder = { id: dbOrderId, status: 'PENDING' }
      const get = vi.spyOn(httpService, 'get').mockResolvedValue(dbOrder)

      await expect(orderService.getById(dbOrderId)).resolves.toBe(dbOrder)
      expect(get).toHaveBeenCalledWith(`orders/${dbOrderId}`)
    })

    it('updates the status of a database order through the api', async () => {
      const updated = { id: dbOrderId, status: 'IN_PROGRESS' }
      const patch = vi.spyOn(httpService, 'patch').mockResolvedValue(updated)

      await expect(orderService.updateStatus(dbOrderId, 'IN_PROGRESS')).resolves.toBe(updated)
      expect(patch).toHaveBeenCalledWith(`orders/${dbOrderId}/status`, { status: 'IN_PROGRESS' })
    })
  })
})
