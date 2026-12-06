import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import gigReviewsHandler from '../../api/gigs/[id]/reviews.js'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { calcOrderTotal } from '../../shared/pricing.service.js'
import { clearSeededTables, createMockReq, createMockRes } from './helpers.js'

const demoGigs = loadDemoGigs()
const GIG_ID = toUuid('g101')

async function callApi(query = {}) {
  const res = createMockRes()
  await gigReviewsHandler(createMockReq({ method: 'GET', query: { id: GIG_ID, ...query } }), res)
  return res
}

beforeAll(async () => {
  await clearSeededTables(prisma)
  await seed(prisma, demoGigs)

  const [gig, existingReview] = await Promise.all([
    prisma.gig.findUnique({
      where: { id: GIG_ID },
      include: { packages: { where: { tier: 'BASIC' } } },
    }),
    prisma.review.findFirst({ where: { gigId: GIG_ID }, select: { reviewerId: true } }),
  ])
  const [basicPackage] = gig.packages

  for (let index = 0; index < 6; index += 1) {
    const orderId = randomUUID()
    const createdAt = new Date(Date.UTC(2025, index, 1))
    await prisma.order.create({
      data: {
        id: orderId,
        buyerId: existingReview.reviewerId,
        sellerId: gig.ownerId,
        gigId: GIG_ID,
        packageId: basicPackage.id,
        ...calcOrderTotal(Number(basicPackage.price)),
        status: 'COMPLETED',
        dueAt: new Date(createdAt.getTime() + 3 * 24 * 60 * 60 * 1000),
        createdAt,
      },
    })
    await prisma.review.create({
      data: {
        orderId,
        gigId: GIG_ID,
        reviewerId: existingReview.reviewerId,
        rating: index % 2 === 0 ? 4 : 5,
        text: `Review ${index + 1} ${'with detailed feedback '.repeat(index + 1)}`,
        createdAt,
      },
    })
  }
})

afterAll(async () => {
  await clearSeededTables(prisma)
  await prisma.$disconnect()
})

describe('GET /api/gigs/[id]/reviews', () => {
  it('returns the first page of reviews with the reviewer', async () => {
    const res = await callApi()

    expect(res.statusCode).toBe(200)
    expect(res.body.reviews).toHaveLength(5)
    expect(res.body.total).toBeGreaterThan(5)
    expect(res.body.reviews[0]).toMatchObject({
      gigId: GIG_ID,
      by: {
        fullname: expect.any(String),
        imgUrl: expect.any(String),
        country: expect.any(String),
      },
    })
    expect(res.body.hasMore).toBe(true)
  })

  it('sorts the reviews by most recent', async () => {
    const res = await callApi({ sort: 'recent' })
    const timestamps = res.body.reviews.map((review) => new Date(review.createdAt).getTime())

    expect(timestamps).toEqual([...timestamps].sort((a, b) => b - a))
  })

  it('sorts relevant reviews by text length before date', async () => {
    const res = await callApi()
    const textLengths = res.body.reviews.map((review) => review.text.length)

    expect(textLengths).toEqual([...textLengths].sort((a, b) => b - a))
  })

  it('filters the reviews by rating', async () => {
    const res = await callApi({ rating: '4' })

    expect(res.body.reviews.length).toBeGreaterThan(0)
    expect(res.body.reviews.every((review) => review.rating === 4)).toBe(true)
    expect(res.body.total).toBe(
      await prisma.review.count({ where: { gigId: GIG_ID, rating: 4 } }),
    )
  })

  it('does not filter by an invalid rating', async () => {
    const [allReviews, invalidRatingReviews] = await Promise.all([
      callApi(),
      callApi({ rating: '3.5' }),
    ])

    expect(invalidRatingReviews.body.total).toBe(allReviews.body.total)
  })

  it('returns hasMore false on the last page', async () => {
    const firstPage = await callApi()
    const lastPageNumber = Math.ceil(firstPage.body.total / 5)
    const lastPage = await callApi({ page: String(lastPageNumber) })

    expect(lastPage.body.reviews.length).toBeLessThanOrEqual(5)
    expect(lastPage.body.hasMore).toBe(false)
  })

  it('returns 404 for a gig that does not exist', async () => {
    const res = createMockRes()
    await gigReviewsHandler(
      createMockReq({ method: 'GET', query: { id: randomUUID() } }),
      res,
    )

    expect(res.statusCode).toBe(404)
  })
})
