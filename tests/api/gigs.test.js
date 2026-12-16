import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import gigsHandler from '../../api/gigs/index.js'
import categoriesHandler from '../../api/categories.js'
import filterOptionsHandler from '../../api/gigs/filter-options.js'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { clearSeededTables, createMockReq, createMockRes } from './helpers.js'

const demoGigs = loadDemoGigs()
const PAUSED_GIG_ID = toUuid('test-paused-gig')

// One big page, so these tests see every matching gig
async function getGigs(query = {}) {
  const res = createMockRes()
  await gigsHandler(createMockReq({ query: { pageSize: '100', ...query } }), res)
  expect(res.statusCode).toBe(200)
  return res.body.gigs
}

beforeAll(async () => {
  await clearSeededTables(prisma)
  await seed(prisma, demoGigs)

  // One gig that isn't ACTIVE, to check it never comes back
  const [demoGig] = demoGigs
  const activeGig = await prisma.gig.findUnique({ where: { id: toUuid(demoGig.id) } })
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

// At the top level (not inside a describe), so the categories tests still have a connection
afterAll(async () => {
  await clearSeededTables(prisma)
  await prisma.$disconnect()
})

describe('GET /api/gigs', () => {
  it('returns only active gigs', async () => {
    const gigs = await getGigs()

    expect(gigs).toHaveLength(demoGigs.length)
    expect(gigs.map((gig) => gig.id)).not.toContain(PAUSED_GIG_ID)
  })

  it('returns gigs in the preview shape', async () => {
    const gigs = await getGigs()
    const demoGig = demoGigs.find((gig) => gig.id === 'g101')
    const gig = gigs.find(({ id }) => id === toUuid('g101'))

    expect(gig).toEqual({
      id: toUuid('g101'),
      title: demoGig.title,
      images: demoGig.images,
      category: demoGig.category,
      price: demoGig.price,
      daysToMake: demoGig.daysToMake,
      owner: {
        id: toUuid(demoGig.owner.id),
        fullname: demoGig.owner.fullname,
        imgUrl: demoGig.owner.imgUrl,
        level: demoGig.owner.level,
      },
      rating: expect.any(Number),
      reviewsCount: demoGig.reviews.length,
    })
  })

  it('returns rating and reviewsCount for every gig without the reviews array', async () => {
    const gigs = await getGigs()

    expect(gigs).toHaveLength(demoGigs.length)
    gigs.forEach((gig) => {
      const demoGig = demoGigs.find(({ id }) => toUuid(id) === gig.id)
      const ratings = demoGig.reviews.map((review) => review.rating)
      const avg = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length

      expect(gig).not.toHaveProperty('reviews')
      expect(gig.reviewsCount).toBe(ratings.length)
      expect(gig.rating).toBe(Math.round(avg * 10) / 10)
    })
  })

  it('filters gigs by txt and category together', async () => {
    const gigs = await getGigs({ txt: 'LOGO', category: 'graphics-design' })
    const expectedIds = demoGigs
      .filter(
        (gig) => gig.title.toLowerCase().includes('logo') && gig.category === 'graphics-design',
      )
      .map((gig) => toUuid(gig.id))

    expect(expectedIds.length).toBeGreaterThan(0)
    expect(gigs.map((gig) => gig.id).sort()).toEqual(expectedIds.sort())
  })

  it('filters by starting price and delivery days in the db', async () => {
    const gigs = await getGigs({ minPrice: '50', maxPrice: '100', daysToMake: '3' })
    const expectedIds = demoGigs
      .filter((gig) => gig.price >= 50 && gig.price <= 100 && gig.daysToMake <= 3)
      .map((gig) => toUuid(gig.id))

    expect(expectedIds.length).toBeGreaterThan(0)
    expect(gigs.map((gig) => gig.id).sort()).toEqual(expectedIds.sort())
  })

  it('returns one page with the total and the page count', async () => {
    const res = createMockRes()
    await gigsHandler(createMockReq({ query: { sortBy: 'newest', page: '2' } }), res)

    const newestIds = [...demoGigs]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((gig) => toUuid(gig.id))
    expect(res.body).toMatchObject({
      total: demoGigs.length,
      page: 2,
      pageCount: Math.ceil(demoGigs.length / 12),
    })
    expect(res.body.gigs.map((gig) => gig.id)).toEqual(newestIds.slice(12, 24))
  })
})

describe('GET /api/gigs sorted by recommended', () => {
  const FEW_REVIEWS_GIG_ID = toUuid('test-few-reviews-gig')
  const MANY_REVIEWS_GIG_ID = toUuid('test-many-reviews-gig')
  const UNRATED_GIG_ID = toUuid('test-unrated-gig')
  const gigIds = [FEW_REVIEWS_GIG_ID, MANY_REVIEWS_GIG_ID, UNRATED_GIG_ID]

  async function addRatedGig(id, ratings) {
    const demoGig = await prisma.gig.findUnique({ where: { id: toUuid('g101') } })
    const packageId = toUuid(`${id}-BASIC`)
    const buyerId = toUuid(demoGigs[0].reviews[0].by.id)
    await prisma.gig.create({
      data: {
        id,
        ownerId: demoGig.ownerId,
        categoryId: demoGig.categoryId,
        title: 'I will test the recommended order',
        description: 'A gig for the sort test',
        images: [],
        status: 'ACTIVE',
        packages: {
          create: {
            id: packageId,
            tier: 'BASIC',
            title: 'Basic',
            description: 'Basic',
            price: 50,
            daysToMake: 3,
          },
        },
      },
    })
    const orders = ratings.map((_, idx) => ({
      id: toUuid(`${id}-order-${idx}`),
      buyerId,
      sellerId: demoGig.ownerId,
      gigId: id,
      packageId,
      ...calcOrderTotal(50),
      status: 'COMPLETED',
      dueAt: new Date(),
    }))
    await prisma.order.createMany({ data: orders })
    await prisma.review.createMany({
      data: ratings.map((rating, idx) => ({
        orderId: orders[idx].id,
        gigId: id,
        reviewerId: buyerId,
        rating,
        text: 'Review',
      })),
    })
  }

  beforeAll(async () => {
    await addRatedGig(FEW_REVIEWS_GIG_ID, Array(9).fill(5))
    await addRatedGig(MANY_REVIEWS_GIG_ID, [...Array(900).fill(5), ...Array(100).fill(4)])
    await addRatedGig(UNRATED_GIG_ID, [])
  })

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { gigId: { in: gigIds } } })
    await prisma.gig.deleteMany({ where: { id: { in: gigIds } } })
  })

  it('does not put a 5.0 gig with 9 reviews above a 4.9 gig with 1,000', async () => {
    const gigs = await getGigs({ sortBy: 'recommended' })
    const manyReviewsIdx = gigs.findIndex(({ id }) => id === MANY_REVIEWS_GIG_ID)
    const fewReviewsIdx = gigs.findIndex(({ id }) => id === FEW_REVIEWS_GIG_ID)

    expect(gigs[manyReviewsIdx]).toMatchObject({ rating: 4.9, reviewsCount: 1000 })
    expect(gigs[fewReviewsIdx]).toMatchObject({ rating: 5, reviewsCount: 9 })
    expect(manyReviewsIdx).toBeLessThan(fewReviewsIdx)
  })

  it('puts a gig without reviews last', async () => {
    const gigs = await getGigs({ sortBy: 'recommended' })

    expect(gigs.at(-1)).toMatchObject({ id: UNRATED_GIG_ID, rating: null, reviewsCount: 0 })
  })
})

describe('GET /api/gigs/filter-options', () => {
  it('returns the languages and countries with gig counts', async () => {
    // Two sellers with known details (the seed may leave them empty)
    const [first, second] = [...new Set(demoGigs.map((gig) => gig.owner.id))]
    await prisma.user.update({
      where: { id: toUuid(first) },
      data: { languages: ['English', 'Hebrew'], country: 'Israel' },
    })
    await prisma.user.update({
      where: { id: toUuid(second) },
      data: { languages: ['English'], country: 'Spain' },
    })
    const activeGigsOf = (ownerId) =>
      prisma.gig.count({ where: { ownerId: toUuid(ownerId), status: 'ACTIVE' } })
    const [firstCount, secondCount] = [await activeGigsOf(first), await activeGigsOf(second)]

    const res = createMockRes()
    await filterOptionsHandler(createMockReq({ query: {} }), res)

    expect(res.statusCode).toBe(200)
    const { languages, countries } = res.body
    expect(languages.find((item) => item.value === 'English').count).toBeGreaterThanOrEqual(
      firstCount + secondCount,
    )
    expect(languages.find((item) => item.value === 'Hebrew').count).toBeGreaterThanOrEqual(
      firstCount,
    )
    expect(countries.find((item) => item.value === 'Israel').count).toBeGreaterThanOrEqual(
      firstCount,
    )
    // The most common first
    const counts = languages.map((item) => item.count)
    expect(counts).toEqual([...counts].sort((a, b) => b - a))

    // The same search as the results: a title nobody has → empty lists
    const emptyRes = createMockRes()
    await filterOptionsHandler(createMockReq({ query: { txt: 'no gig has this' } }), emptyRes)
    expect(emptyRes.body).toEqual({ languages: [], countries: [] })
  })
})

describe('GET /api/categories', () => {
  it('returns all categories', async () => {
    const res = createMockRes()
    await categoriesHandler(createMockReq(), res)

    const dbCategories = await prisma.category.findMany()
    const demoCategorySlugs = new Set(demoGigs.map((gig) => gig.category))

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveLength(dbCategories.length)
    expect(res.body.map((category) => category.slug).sort()).toEqual(
      dbCategories.map((category) => category.slug).sort(),
    )
    demoCategorySlugs.forEach((slug) => {
      expect(res.body.map((category) => category.slug)).toContain(slug)
    })
    res.body.forEach((category) => {
      expect(Object.keys(category).sort()).toEqual(['id', 'name', 'parentId', 'slug'])
    })
  })
})
