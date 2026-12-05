import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { calcOrderTotal, roundToCents } from '../shared/pricing.service.js'

const DAY = 24 * 60 * 60 * 1000

const PACKAGE_TIERS = [
  {
    tier: 'BASIC',
    title: 'Basic',
    description: 'The essentials to get started',
    priceFactor: 1,
    extraDays: 0,
    revisions: 1,
    features: ['Commercial use'],
  },
  {
    tier: 'STANDARD',
    title: 'Standard',
    description: 'More revisions and extra polish',
    priceFactor: 2,
    extraDays: 2,
    revisions: 3,
    features: ['Commercial use', 'Source files'],
  },
  {
    tier: 'PREMIUM',
    title: 'Premium',
    description: 'The full package with priority support',
    priceFactor: 3,
    extraDays: 4,
    revisions: 5,
    features: ['Commercial use', 'Source files', 'Priority support'],
  },
]

export const DEMO_ORDER_STATUSES = ['PENDING', 'IN_PROGRESS', 'DELIVERED', 'COMPLETED', 'CANCELLED']

const DEMO_ORDER_DATES = {
  PENDING: { createdDaysAgo: 0, dueInDays: 3 },
  IN_PROGRESS: { createdDaysAgo: 2, dueInDays: 2 },
  DELIVERED: { createdDaysAgo: 5, dueInDays: 1, deliveredDaysAgo: 1 },
  COMPLETED: { createdDaysAgo: 12, dueInDays: -7, deliveredDaysAgo: 8 },
  CANCELLED: { createdDaysAgo: 20, dueInDays: -15 },
}

export function loadDemoGigs() {
  const fileUrl = new URL('../src/data/gigs.json', import.meta.url)
  return JSON.parse(readFileSync(fileUrl, 'utf8'))
}

// The DB uses UUIDs, but the demo data has ids like "g101".
// The same demo id always becomes the same UUID, so running the seed twice updates
// the same rows instead of creating duplicates.
export function toUuid(demoId) {
  const hex = createHash('sha1').update(`fiverr-demo:${demoId}`).digest('hex').slice(0, 32)
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-')
}

function toSeller(owner) {
  return {
    id: toUuid(owner.id),
    username: owner.id,
    fullname: owner.fullname,
    imgUrl: owner.imgUrl,
    isSeller: true,
    level: owner.level,
  }
}

function toBuyer(reviewer) {
  return {
    id: toUuid(reviewer.id),
    username: reviewer.id,
    fullname: reviewer.fullname,
    imgUrl: reviewer.imgUrl,
    isSeller: false,
    level: 'NEW',
    country: reviewer.country,
  }
}

function pickMostFrequent(ids) {
  const counts = new Map()
  let topId = null
  for (const id of ids) {
    counts.set(id, (counts.get(id) ?? 0) + 1)
    if (topId === null || counts.get(id) > counts.get(topId)) topId = id
  }
  return topId
}

function toDemoAccount({ id, fullname }) {
  return { id: toUuid(id), username: id, fullname }
}

export function getDemoAccounts(demoGigs) {
  const owners = demoGigs.map(({ owner }) => owner)
  const sellerIds = new Set(owners.map(({ id }) => id))
  const buyers = demoGigs
    .flatMap(({ reviews }) => reviews.map(({ by }) => by))
    .filter(({ id }) => !sellerIds.has(id))

  const sellerId = pickMostFrequent(owners.map(({ id }) => id))
  const buyerId = pickMostFrequent(buyers.map(({ id }) => id))
  const seller = owners.find(({ id }) => id === sellerId)
  const buyer = buyers.find(({ id }) => id === buyerId)

  return {
    seller: seller ? toDemoAccount(seller) : null,
    buyer: buyer ? toDemoAccount(buyer) : null,
  }
}

export function buildDemoOrders(demoGigs, now = Date.now()) {
  const { seller, buyer } = getDemoAccounts(demoGigs)
  const sellerGigs = demoGigs.filter(
    (demoGig) => demoGig.owner.id === seller?.username && demoGig.status === 'ACTIVE',
  )
  if (!buyer || !sellerGigs.length) return []

  return DEMO_ORDER_STATUSES.map((status, idx) => {
    const demoGig = sellerGigs[idx % sellerGigs.length]
    const { createdDaysAgo, dueInDays, deliveredDaysAgo } = DEMO_ORDER_DATES[status]
    return {
      id: toUuid(`demo-order-${status}`),
      buyerId: buyer.id,
      sellerId: seller.id,
      gigId: toUuid(demoGig.id),
      packageId: toUuid(`${demoGig.id}-BASIC`),
      ...calcOrderTotal(demoGig.price),
      status,
      createdAt: new Date(now - createdDaysAgo * DAY),
      dueAt: new Date(now + dueInDays * DAY),
      deliveredAt: deliveredDaysAgo === undefined ? null : new Date(now - deliveredDaysAgo * DAY),
    }
  })
}

export function buildSeedData(demoGigs, now = Date.now()) {
  const users = new Map(demoGigs.map(({ owner }) => [owner.id, toSeller(owner)]))
  const gigs = []
  const packages = []
  const orders = []
  const reviews = []

  for (const demoGig of demoGigs) {
    const { owner } = demoGig
    const gigId = toUuid(demoGig.id)
    gigs.push({
      id: gigId,
      ownerId: toUuid(owner.id),
      categorySlug: demoGig.category,
      title: demoGig.title,
      description: demoGig.description,
      images: demoGig.images,
      tags: [],
      status: demoGig.status,
      createdAt: new Date(demoGig.createdAt),
    })

    for (const { priceFactor, extraDays, ...tierFields } of PACKAGE_TIERS) {
      packages.push({
        id: toUuid(`${demoGig.id}-${tierFields.tier}`),
        gigId,
        ...tierFields,
        price: roundToCents(demoGig.price * priceFactor),
        daysToMake: demoGig.daysToMake + extraDays,
      })
    }

    // Every review needs a completed order, made on the BASIC package
    for (const demoReview of demoGig.reviews) {
      const reviewer = demoReview.by
      users.set(reviewer.id, { ...toBuyer(reviewer), ...users.get(reviewer.id) })

      // Realistic dates: ordered, delivered on time, and reviewed a day after delivery
      const reviewedAt = demoReview.createdAt
      const deliveredAt = reviewedAt - DAY
      const createdAt = Math.max(deliveredAt - demoGig.daysToMake * DAY, demoGig.createdAt)
      const orderId = toUuid(`order-${demoReview.id}`)

      orders.push({
        id: orderId,
        buyerId: toUuid(reviewer.id),
        sellerId: toUuid(owner.id),
        gigId,
        packageId: toUuid(`${demoGig.id}-BASIC`),
        ...calcOrderTotal(demoGig.price),
        status: 'COMPLETED',
        createdAt: new Date(createdAt),
        dueAt: new Date(createdAt + demoGig.daysToMake * DAY),
        deliveredAt: new Date(deliveredAt),
      })

      reviews.push({
        id: toUuid(demoReview.id),
        orderId,
        gigId,
        reviewerId: toUuid(reviewer.id),
        rating: demoReview.rating,
        text: demoReview.txt,
        createdAt: new Date(reviewedAt),
      })
    }
  }

  orders.push(...buildDemoOrders(demoGigs, now))

  return { users: [...users.values()], gigs, packages, orders, reviews }
}
