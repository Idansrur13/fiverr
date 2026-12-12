import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import wishlistHandler from '../../api/wishlist/index.js'
import wishlistItemHandler from '../../api/wishlist/[gigId].js'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { clearSeededTables, createMockReq, createMockRes } from './helpers.js'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}))

const VALID_TOKEN = 'valid-token'
const demoGigs = loadDemoGigs()
const [firstGig, secondGig, thirdGig] = demoGigs.map((gig) => toUuid(gig.id))

let buyer

async function callApi(handler, { method = 'GET', body, query = {}, token = VALID_TOKEN } = {}) {
  const res = createMockRes()
  const headers = token ? { authorization: `Bearer ${token}` } : {}
  await handler(createMockReq({ method, body, query, headers }), res)
  return res
}

const save = (gigId) => callApi(wishlistHandler, { method: 'POST', body: { gigId } })
const remove = (gigId) => callApi(wishlistItemHandler, { method: 'DELETE', query: { gigId } })
const list = (query) => callApi(wishlistHandler, { query })

beforeAll(async () => {
  await prisma.wishlistItem.deleteMany()
  await clearSeededTables(prisma)
  await seed(prisma, demoGigs)
  const id = randomUUID()
  buyer = await prisma.user.create({
    data: { id, username: `buyer_${id.slice(0, 8)}`, fullname: 'Liam Brooks' },
  })
  getUser.mockImplementation(async (token) =>
    token === VALID_TOKEN
      ? { data: { user: { id: buyer.id, email: 'liam@test.com' } }, error: null }
      : { data: { user: null }, error: new Error('Invalid JWT') },
  )
})

afterAll(async () => {
  await prisma.wishlistItem.deleteMany()
  await clearSeededTables(prisma)
  await prisma.$disconnect()
})

describe('/api/wishlist', () => {
  it('returns 401 without a token', async () => {
    expect((await callApi(wishlistHandler, { token: null })).statusCode).toBe(401)
    expect((await callApi(wishlistHandler, { method: 'POST', token: null })).statusCode).toBe(401)
    expect((await callApi(wishlistItemHandler, { method: 'DELETE', token: null })).statusCode).toBe(
      401,
    )
  })

  it('saves a gig and lists it', async () => {
    expect((await save(firstGig)).statusCode).toBe(201)
    expect((await save(secondGig)).statusCode).toBe(201)

    const res = await list()
    expect(res.statusCode).toBe(200)
    // The card shape, the last saved first
    expect(res.body.map((gig) => gig.id)).toEqual([secondGig, firstGig])
    expect(res.body[0]).toHaveProperty('price')
    expect(res.body[0]).toHaveProperty('owner')
    expect(res.body[0]).not.toHaveProperty('reviews')
    expect(res.body[0].reviewsCount).toBe(demoGigs[1].reviews.length)
    expect(res.body[0].rating).toBeGreaterThanOrEqual(1)

    expect((await list({ ids: '1' })).body).toEqual([secondGig, firstGig])
  })

  it('does not fail when saving the same gig twice', async () => {
    expect((await save(thirdGig)).statusCode).toBe(201)
    expect((await save(thirdGig)).statusCode).toBe(201)

    const ids = (await list({ ids: '1' })).body
    expect(ids.filter((id) => id === thirdGig)).toHaveLength(1)
  })

  it('removes a saved gig', async () => {
    expect((await remove(thirdGig)).statusCode).toBe(200)
    expect((await list({ ids: '1' })).body).not.toContain(thirdGig)
    // Removing a gig that isn't saved is fine
    expect((await remove(thirdGig)).statusCode).toBe(200)
  })

  it('does not return paused gigs', async () => {
    await prisma.gig.update({ where: { id: firstGig }, data: { status: 'PAUSED' } })

    expect((await list()).body.map((gig) => gig.id)).not.toContain(firstGig)
    expect((await list({ ids: '1' })).body).not.toContain(firstGig)

    await prisma.gig.update({ where: { id: firstGig }, data: { status: 'ACTIVE' } })
  })

  it('returns 404 for a gig that does not exist', async () => {
    expect((await save(randomUUID())).statusCode).toBe(404)
    expect((await save('g101')).statusCode).toBe(404)
  })

  it('does not save a gig that is not active', async () => {
    await prisma.gig.update({ where: { id: thirdGig }, data: { status: 'PAUSED' } })

    expect((await save(thirdGig)).statusCode).toBe(404)
    expect(await prisma.wishlistItem.count({ where: { gigId: thirdGig } })).toBe(0)

    await prisma.gig.update({ where: { id: thirdGig }, data: { status: 'ACTIVE' } })
  })

  it('returns 404, not 500, when deleting an id that is not a uuid', async () => {
    expect((await remove('g101')).statusCode).toBe(404)
  })

  it('counts the saves of a gig without the given user', async () => {
    const id = randomUUID()
    const other = await prisma.user.create({
      data: { id, username: `other_${id.slice(0, 8)}`, fullname: 'Noa Levi' },
    })
    await prisma.wishlistItem.create({ data: { userId: other.id, gigId: thirdGig } })
    await save(thirdGig)
    const count = async (query) => {
      const res = await callApi(wishlistItemHandler, { query: { gigId: thirdGig, ...query } })
      return res.body.count
    }

    // Public: no token needed
    expect(
      (await callApi(wishlistItemHandler, { query: { gigId: thirdGig }, token: null })).statusCode,
    ).toBe(200)
    expect(await count()).toBe(2)
    expect(await count({ excludeUserId: buyer.id })).toBe(1)
    expect((await callApi(wishlistItemHandler, { query: { gigId: 'g101' } })).statusCode).toBe(404)

    await remove(thirdGig)
    await prisma.user.delete({ where: { id: other.id } })
  })

  it("does not show or delete another user's saved gigs", async () => {
    const id = randomUUID()
    const other = await prisma.user.create({
      data: { id, username: `other_${id.slice(0, 8)}`, fullname: 'Noa Levi' },
    })
    await prisma.wishlistItem.create({ data: { userId: other.id, gigId: firstGig } })
    await remove(firstGig)

    expect((await list({ ids: '1' })).body).not.toContain(firstGig)
    expect((await list()).body.map((gig) => gig.id)).not.toContain(firstGig)
    expect(await prisma.wishlistItem.count({ where: { userId: other.id, gigId: firstGig } })).toBe(
      1,
    )

    await prisma.wishlistItem.deleteMany({ where: { userId: other.id } })
    await prisma.user.delete({ where: { id: other.id } })
  })

  it('removes the saved gigs with the gig', async () => {
    await save(secondGig)
    // The gig's reviews and orders go first; its packages go with it
    await prisma.review.deleteMany({ where: { gigId: secondGig } })
    await prisma.order.deleteMany({ where: { gigId: secondGig } })
    await prisma.gig.delete({ where: { id: secondGig } })

    expect(await prisma.wishlistItem.count({ where: { gigId: secondGig } })).toBe(0)
  })
})
