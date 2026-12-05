import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import gigsHandler from '../../api/gigs/index.js'
import gigHandler from '../../api/gigs/[id].js'
import sellerGigsHandler from '../../api/seller/gigs.js'
import sellerGigHandler from '../../api/seller/gigs/[id].js'
import { prisma } from '../../api/_lib/prisma.js'
import { categoryService } from '../../src/services/category.service.js'
import { createMockReq, createMockRes } from './helpers.js'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}))

const VALID_TOKEN = 'valid-token'
const createdUserIds = []

let seller
let otherSeller
let buyer

async function createUser({ isSeller }) {
  const id = randomUUID()
  createdUserIds.push(id)
  return prisma.user.create({
    data: { id, username: `user_${id.slice(0, 8)}`, fullname: 'Maya Cohen', isSeller },
  })
}

function signInAs(user) {
  getUser.mockImplementation(async (token) =>
    token === VALID_TOKEN
      ? { data: { user: { id: user.id, email: `${user.username}@test.com` } }, error: null }
      : { data: { user: null }, error: new Error('Invalid JWT') },
  )
}

async function callApi(handler, { method = 'GET', body, query = {}, token = VALID_TOKEN } = {}) {
  const res = createMockRes()
  const headers = token ? { authorization: `Bearer ${token}` } : {}
  await handler(createMockReq({ method, body, query, headers }), res)
  return res
}

function makeGig(overrides = {}) {
  return {
    title: 'I will design a modern logo for your brand',
    category: 'graphics-design',
    description: 'A clean logo with two concepts to choose from',
    tags: ['logo', 'branding'],
    images: ['https://example.test/logo.jpg'],
    status: 'ACTIVE',
    packages: [
      {
        tier: 'BASIC',
        title: 'Basic logo',
        description: 'One concept',
        price: 25,
        daysToMake: 3,
        revisions: 1,
        features: ['Logo transparency'],
      },
      {
        tier: 'STANDARD',
        title: 'Standard logo',
        description: 'Two concepts',
        price: 60,
        daysToMake: 5,
        revisions: 3,
        features: ['Logo transparency', 'Vector file'],
      },
    ],
    ...overrides,
  }
}

async function createGigAs(user, overrides) {
  signInAs(user)
  const res = await callApi(gigsHandler, { method: 'POST', body: makeGig(overrides) })
  expect(res.statusCode).toBe(201)
  return res.body
}

function updateGig(gigId, body) {
  return callApi(gigHandler, { method: 'PUT', query: { id: gigId }, body })
}

function deleteGig(gigId) {
  return callApi(gigHandler, { method: 'DELETE', query: { id: gigId } })
}

function setGigStatus(gigId, status) {
  return callApi(sellerGigHandler, { method: 'PATCH', query: { id: gigId }, body: { status } })
}

beforeAll(async () => {
  await prisma.$transaction(
    categoryService.getCategories().map((category) =>
      prisma.category.upsert({
        where: { slug: category.slug },
        update: {},
        // Only the DB's columns (the category page's tagline and searches live in the front)
        create: { name: category.name, slug: category.slug },
      }),
    ),
  )
  seller = await createUser({ isSeller: true })
  otherSeller = await createUser({ isSeller: true })
  buyer = await createUser({ isSeller: false })
})

beforeEach(() => {
  getUser.mockReset()
})

afterAll(async () => {
  await prisma.order.deleteMany({ where: { sellerId: { in: createdUserIds } } })
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } })
  await prisma.$disconnect()
})

describe('seller gigs API', () => {
  it('returns 401 without a token', async () => {
    signInAs(seller)
    const gigId = randomUUID()

    const responses = await Promise.all([
      callApi(gigsHandler, { method: 'POST', body: makeGig(), token: null }),
      callApi(gigHandler, { method: 'PUT', query: { id: gigId }, body: makeGig(), token: null }),
      callApi(gigHandler, { method: 'DELETE', query: { id: gigId }, token: null }),
      callApi(sellerGigsHandler, { token: null }),
      callApi(sellerGigsHandler, { token: 'expired-token' }),
    ])

    responses.forEach((res) => expect(res.statusCode).toBe(401))
  })

  it('creates a gig with packages for the logged in seller', async () => {
    signInAs(seller)

    const res = await callApi(gigsHandler, { method: 'POST', body: makeGig() })

    expect(res.statusCode).toBe(201)
    expect(res.body).toMatchObject({
      id: expect.any(String),
      title: 'I will design a modern logo for your brand',
      category: 'graphics-design',
      tags: ['logo', 'branding'],
      status: 'ACTIVE',
      price: 25,
      daysToMake: 3,
      ordersCount: 0,
    })
    expect(res.body.packages).toEqual([
      expect.objectContaining({ tier: 'BASIC', title: 'Basic logo', price: 25, revisions: 1 }),
      expect.objectContaining({
        tier: 'STANDARD',
        price: 60,
        features: ['Logo transparency', 'Vector file'],
      }),
    ])

    const dbGig = await prisma.gig.findUnique({
      where: { id: res.body.id },
      include: { packages: true, category: true },
    })
    expect(dbGig.ownerId).toBe(seller.id)
    expect(dbGig.category.slug).toBe('graphics-design')
    expect(dbGig.packages).toHaveLength(2)
  })

  it('rejects an invalid gig with 400', async () => {
    signInAs(seller)
    const [basicPackage] = makeGig().packages
    const invalidGigs = [
      makeGig({ title: '   ' }),
      makeGig({ title: 'a'.repeat(81) }),
      makeGig({ category: 'no-such-category' }),
      makeGig({ packages: [{ ...basicPackage, price: 0 }] }),
      makeGig({ packages: [{ ...basicPackage, daysToMake: 0 }] }),
      makeGig({ packages: [{ ...basicPackage, daysToMake: 91 }] }),
      makeGig({ packages: [] }),
      makeGig({ status: 'DELETED' }),
    ]
    const gigsBefore = await prisma.gig.count({ where: { ownerId: seller.id } })

    const responses = await Promise.all(
      invalidGigs.map((body) => callApi(gigsHandler, { method: 'POST', body })),
    )

    responses.forEach((res) => {
      expect(res.statusCode).toBe(400)
      expect(res.body.error).toEqual(expect.any(String))
    })
    expect(await prisma.gig.count({ where: { ownerId: seller.id } })).toBe(gigsBefore)
  })

  it('rejects creating a gig for a user who is not a seller', async () => {
    signInAs(buyer)

    const res = await callApi(gigsHandler, { method: 'POST', body: makeGig() })

    expect(res.statusCode).toBe(403)
    expect(await prisma.gig.count({ where: { ownerId: buyer.id } })).toBe(0)
  })

  it('updates a gig of the owner', async () => {
    const gig = await createGigAs(seller)
    const [basicPackage] = gig.packages

    const res = await updateGig(gig.id, {
      ...makeGig(),
      title: 'I will design a minimalist logo',
      status: 'PAUSED',
      packages: [
        { ...makeGig().packages[0], price: 30 },
        {
          tier: 'PREMIUM',
          title: 'Full brand kit',
          description: 'Logo, colors and fonts',
          price: 150,
          daysToMake: 10,
          revisions: 5,
          features: ['Brand guide'],
        },
      ],
    })

    expect(res.statusCode).toBe(200)
    expect(res.body).toMatchObject({
      id: gig.id,
      title: 'I will design a minimalist logo',
      status: 'PAUSED',
      price: 30,
    })
    expect(res.body.packages.map((pkg) => pkg.tier)).toEqual(['BASIC', 'PREMIUM'])
    expect(res.body.packages[0].id).toBe(basicPackage.id)

    const dbPackages = await prisma.package.findMany({ where: { gigId: gig.id } })
    expect(dbPackages.map((pkg) => pkg.tier).sort()).toEqual(['BASIC', 'PREMIUM'])
  })

  it('returns 403 when updating a gig of another user', async () => {
    const gig = await createGigAs(otherSeller)
    signInAs(seller)

    const res = await updateGig(gig.id, makeGig({ title: 'I will take over this gig' }))

    expect(res.statusCode).toBe(403)
    const dbGig = await prisma.gig.findUnique({ where: { id: gig.id } })
    expect(dbGig.title).toBe(gig.title)
  })

  it('returns 403 when deleting a gig of another user', async () => {
    const gig = await createGigAs(otherSeller)
    signInAs(seller)

    const res = await deleteGig(gig.id)

    expect(res.statusCode).toBe(403)
    expect(await prisma.gig.count({ where: { id: gig.id } })).toBe(1)
  })

  it('returns 404 for a gig that does not exist', async () => {
    signInAs(seller)

    const responses = await Promise.all([
      updateGig(randomUUID(), makeGig()),
      deleteGig(randomUUID()),
      deleteGig('g101'),
    ])

    responses.forEach((res) => expect(res.statusCode).toBe(404))
  })

  it('deletes a gig of the owner', async () => {
    const gig = await createGigAs(seller)

    const res = await deleteGig(gig.id)

    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ id: gig.id })
    expect(await prisma.gig.count({ where: { id: gig.id } })).toBe(0)
    expect(await prisma.package.count({ where: { gigId: gig.id } })).toBe(0)
  })

  it('returns 409 when deleting a gig that has orders', async () => {
    const gig = await createGigAs(seller)
    const [basicPackage] = gig.packages
    await prisma.order.create({
      data: {
        buyerId: buyer.id,
        sellerId: seller.id,
        gigId: gig.id,
        packageId: basicPackage.id,
        price: 25,
        serviceFee: 2.5,
        total: 27.5,
        dueAt: new Date(),
      },
    })

    const res = await deleteGig(gig.id)

    expect(res.statusCode).toBe(409)
    expect(await prisma.gig.count({ where: { id: gig.id } })).toBe(1)
  })

  it('lists only the gigs of the logged in seller, filtered by status', async () => {
    const listSeller = await createUser({ isSeller: true })
    const logoGig = await createGigAs(listSeller, { title: 'I will design your logo' })
    const websiteGig = await createGigAs(listSeller, { title: 'I will build your website' })
    await createGigAs(listSeller, { title: 'I will write your blog posts', status: 'DRAFT' })
    await createGigAs(otherSeller, { title: 'I will edit your videos' })
    await prisma.order.create({
      data: {
        buyerId: buyer.id,
        sellerId: listSeller.id,
        gigId: logoGig.id,
        packageId: logoGig.packages[0].id,
        price: 25,
        serviceFee: 2.5,
        total: 27.5,
        dueAt: new Date(),
      },
    })
    signInAs(listSeller)

    const activeRes = await callApi(sellerGigsHandler, { query: { status: 'ACTIVE' } })
    const allRes = await callApi(sellerGigsHandler)
    const invalidRes = await callApi(sellerGigsHandler, { query: { status: 'DELETED' } })

    expect(activeRes.statusCode).toBe(200)
    expect(activeRes.body.map((gig) => gig.id).sort()).toEqual([logoGig.id, websiteGig.id].sort())
    expect(activeRes.body.find((gig) => gig.id === logoGig.id).ordersCount).toBe(1)
    expect(activeRes.body.find((gig) => gig.id === websiteGig.id).ordersCount).toBe(0)
    expect(allRes.body.map((gig) => gig.title).sort()).toEqual([
      'I will build your website',
      'I will design your logo',
      'I will write your blog posts',
    ])
    expect(invalidRes.statusCode).toBe(400)
  })

  it('loads one gig of the logged in seller, whatever its status', async () => {
    const gig = await createGigAs(seller, { status: 'DRAFT' })

    const res = await callApi(sellerGigHandler, { query: { id: gig.id } })

    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual(gig)
  })

  it('pauses and activates a gig of the owner', async () => {
    const gig = await createGigAs(seller)

    const paused = await setGigStatus(gig.id, 'PAUSED')
    expect(paused.statusCode).toBe(200)
    expect(paused.body).toMatchObject({ id: gig.id, status: 'PAUSED', price: 25 })

    const activated = await setGigStatus(gig.id, 'ACTIVE')
    expect(activated.statusCode).toBe(200)
    expect(activated.body.status).toBe('ACTIVE')

    const draft = await setGigStatus(gig.id, 'DRAFT')
    expect(draft.body.status).toBe('DRAFT')
    expect((await prisma.gig.findUnique({ where: { id: gig.id } })).status).toBe('DRAFT')
  })

  it("returns 403 when changing the status of another user's gig", async () => {
    const gig = await createGigAs(otherSeller)
    signInAs(seller)

    const res = await setGigStatus(gig.id, 'PAUSED')

    expect(res.statusCode).toBe(403)
    expect((await prisma.gig.findUnique({ where: { id: gig.id } })).status).toBe('ACTIVE')
  })

  it('rejects activating a gig without a basic package', async () => {
    const gig = await createGigAs(seller, { status: 'DRAFT' })
    await prisma.package.deleteMany({ where: { gigId: gig.id, tier: 'BASIC' } })

    const res = await setGigStatus(gig.id, 'ACTIVE')

    expect(res.statusCode).toBe(400)
    expect((await prisma.gig.findUnique({ where: { id: gig.id } })).status).toBe('DRAFT')
  })

  it('rejects an unknown status and a missing gig', async () => {
    const gig = await createGigAs(seller)

    const responses = await Promise.all([
      setGigStatus(gig.id, 'DELETED'),
      setGigStatus(randomUUID(), 'PAUSED'),
      setGigStatus('g101', 'PAUSED'),
      callApi(sellerGigHandler, {
        method: 'PATCH',
        query: { id: gig.id },
        body: { status: 'PAUSED' },
        token: null,
      }),
    ])

    expect(responses.map((res) => res.statusCode)).toEqual([400, 404, 404, 401])
  })

  it('returns the cancelled orders count of each gig', async () => {
    const countSeller = await createUser({ isSeller: true })
    const gig = await createGigAs(countSeller)
    const otherGig = await createGigAs(countSeller, { title: 'I will design your business card' })
    const [basicPackage] = gig.packages
    await prisma.order.createMany({
      data: ['CANCELLED', 'CANCELLED', 'COMPLETED'].map((status) => ({
        buyerId: buyer.id,
        sellerId: countSeller.id,
        gigId: gig.id,
        packageId: basicPackage.id,
        price: 25,
        serviceFee: 2.5,
        total: 27.5,
        dueAt: new Date(),
        status,
      })),
    })
    signInAs(countSeller)

    const res = await callApi(sellerGigsHandler)
    const gigById = Object.fromEntries(res.body.map((sellerGig) => [sellerGig.id, sellerGig]))

    expect(gigById[gig.id]).toMatchObject({ ordersCount: 3, cancelledCount: 2 })
    expect(gigById[otherGig.id]).toMatchObject({ ordersCount: 0, cancelledCount: 0 })
  })

  it('returns 404 when loading a gig of another user', async () => {
    const gig = await createGigAs(otherSeller)
    signInAs(seller)

    const responses = await Promise.all([
      callApi(sellerGigHandler, { query: { id: gig.id } }),
      callApi(sellerGigHandler, { query: { id: 'g101' } }),
    ])

    responses.forEach((res) => expect(res.statusCode).toBe(404))
  })
})
