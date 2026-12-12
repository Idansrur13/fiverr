import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import gigHandler from '../../api/gigs/[id].js'
import priceRangesHandler, { getPriceRanges } from '../../api/gigs/price-ranges.js'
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
const [demoGig] = demoGigs
const PAUSED_GIG_ID = toUuid('test-paused-details-gig')

let gigOwnerId

async function getGig(id, token) {
  const res = createMockRes()
  const headers = token ? { authorization: `Bearer ${token}` } : {}
  await gigHandler(createMockReq({ method: 'GET', query: { id }, headers }), res)
  return res
}

function signInAs(userId) {
  getUser.mockImplementation(async (token) =>
    token === VALID_TOKEN
      ? { data: { user: { id: userId } }, error: null }
      : { data: { user: null }, error: new Error('Invalid JWT') },
  )
}

async function getRanges(query = {}) {
  const res = createMockRes()
  await priceRangesHandler(createMockReq({ method: 'GET', query }), res)
  expect(res.statusCode).toBe(200)
  return res.body
}

beforeAll(async () => {
  await clearSeededTables(prisma)
  await seed(prisma, demoGigs)
  const activeGig = await prisma.gig.findUnique({ where: { id: toUuid(demoGig.id) } })
  gigOwnerId = activeGig.ownerId
  await prisma.gig.create({
    data: {
      id: PAUSED_GIG_ID,
      ownerId: activeGig.ownerId,
      categoryId: activeGig.categoryId,
      title: 'I will design a paused logo',
      description: 'Not available right now',
      images: [],
      status: 'PAUSED',
    },
  })
})

afterAll(async () => {
  await clearSeededTables(prisma)
  await prisma.$disconnect()
})

describe('GET /api/gigs/[id]', () => {
  it('returns an active gig with its packages, seller and reviews', async () => {
    const res = await getGig(toUuid(demoGig.id))

    expect(res.statusCode).toBe(200)
    expect(res.body).toMatchObject({
      id: toUuid(demoGig.id),
      title: demoGig.title,
      category: demoGig.category,
      status: 'ACTIVE',
    })
    expect(res.body.packages.map((pkg) => pkg.tier)).toEqual(['BASIC', 'STANDARD', 'PREMIUM'])
    expect(res.body.price).toBe(res.body.packages[0].price)
    // Only the seller's public fields
    expect(Object.keys(res.body.owner).sort()).toEqual(
      [
        'about',
        'country',
        'createdAt',
        'fullname',
        'id',
        'imgUrl',
        'languages',
        'level',
        'rating',
        'username',
      ].sort(),
    )
    // The same review shape as the demo data, newest first
    expect(res.body.reviews).toHaveLength(demoGig.reviews.length)
    expect(Object.keys(res.body.reviews[0]).sort()).toEqual([
      'by',
      'createdAt',
      'id',
      'rating',
      'txt',
    ])
  })

  it('returns 404 for a paused, unknown or not uuid gig', async () => {
    expect((await getGig(PAUSED_GIG_ID)).statusCode).toBe(404)
    expect((await getGig(randomUUID())).statusCode).toBe(404)
    expect((await getGig('g101')).statusCode).toBe(404)
  })

  it('returns a paused gig to its owner only', async () => {
    signInAs(gigOwnerId)
    const ownerRes = await getGig(PAUSED_GIG_ID, VALID_TOKEN)
    expect(ownerRes.statusCode).toBe(200)
    expect(ownerRes.body).toMatchObject({ id: PAUSED_GIG_ID, status: 'PAUSED' })

    expect((await getGig(PAUSED_GIG_ID, 'expired-token')).statusCode).toBe(404)

    signInAs(randomUUID())
    expect((await getGig(PAUSED_GIG_ID, VALID_TOKEN)).statusCode).toBe(404)
  })
})

describe('GET /api/gigs/price-ranges', () => {
  it('splits the starting prices into thirds, ignoring the price limits', async () => {
    const prices = demoGigs.map((gig) => gig.price)

    expect(await getRanges({ maxPrice: '30' })).toEqual(getPriceRanges(prices))
  })

  it('follows the search and the category', async () => {
    const category = demoGig.category
    const prices = demoGigs.filter((gig) => gig.category === category).map((gig) => gig.price)

    expect(await getRanges({ category })).toEqual(getPriceRanges(prices))
  })

  it('returns null when there are fewer than 3 different prices', async () => {
    expect(await getRanges({ txt: 'no gig has this title' })).toBeNull()
    expect(getPriceRanges([10, 10, 20])).toBeNull()
  })
})
