import { readFileSync } from 'node:fs'
import { calcOrderTotal, roundToCents } from '../shared/pricing.service.js'
import { PACKAGE_TIERS, toUuid } from './seed-data.js'

const DAY = 24 * 60 * 60 * 1000
const MARKET_RANDOM_SEED = 197
const MARKET_END = Date.UTC(2026, 10, 30)
const MARKET_START = MARKET_END - 730 * DAY
const SELLERS_PER_CATEGORY = 3
const BUYER_COUNT = 150
const TOP_GIGS_PER_CATEGORY = 2
const SELLER_LEVELS = ['NEW', 'LEVEL_1', 'LEVEL_1', 'LEVEL_2', 'LEVEL_2', 'TOP_RATED']

export function loadMarketBank() {
  const fileUrl = new URL('../src/data/market-bank.json', import.meta.url)
  return JSON.parse(readFileSync(fileUrl, 'utf8'))
}

export function createRandom(seed) {
  let state = seed >>> 0

  function next() {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }

  function int(min, max) {
    return min + Math.floor(next() * (max - min + 1))
  }

  function pick(items) {
    return items[int(0, items.length - 1)]
  }

  function shuffle(items) {
    const shuffled = [...items]
    for (let idx = shuffled.length - 1; idx > 0; idx--) {
      const swapIdx = int(0, idx)
      ;[shuffled[idx], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[idx]]
    }
    return shuffled
  }

  return { next, int, pick, shuffle }
}

export function buildMarketData(demoGigs, { bank = loadMarketBank(), reviewScale = 1 } = {}) {
  const random = createRandom(MARKET_RANDOM_SEED)
  const categorySlugs = Object.keys(bank.categories)
  const usernames = new Set()

  function buildPerson(key) {
    const firstName = random.pick(bank.firstNames)
    const lastName = random.pick(bank.lastNames)
    const baseUsername = `${firstName}_${lastName}`.toLowerCase()
    let username = baseUsername
    while (usernames.has(username)) username = `${baseUsername}${random.int(2, 999)}`
    usernames.add(username)
    const country = random.pick(bank.countries)

    return {
      id: toUuid(key),
      username,
      fullname: `${firstName} ${lastName}`,
      imgUrl: `https://i.pravatar.cc/150?u=${key}`,
      country: country.name,
      languages: country.languages,
    }
  }

  const buyers = Array.from({ length: BUYER_COUNT }, (_, idx) => ({
    ...buildPerson(`market-buyer-${idx + 1}`),
    isSeller: false,
    level: 'NEW',
  }))

  const sellersByCategory = Object.fromEntries(
    categorySlugs.map((slug) => [
      slug,
      Array.from({ length: SELLERS_PER_CATEGORY }, (_, idx) => {
        const person = buildPerson(`market-seller-${slug}-${idx + 1}`)
        const about = random
          .pick(bank.aboutTemplates)
          .replace('{name}', person.fullname.split(' ')[0])
          .replace('{skills}', bank.categories[slug].skills)
          .replace('{years}', String(random.int(2, 12)))
        return { ...person, isSeller: true, level: random.pick(SELLER_LEVELS), about }
      }),
    ]),
  )

  const gigs = []
  const packages = []
  const ratedGigs = demoGigs.map((demoGig) => ({
    key: demoGig.id,
    id: toUuid(demoGig.id),
    categorySlug: demoGig.category,
    ownerId: toUuid(demoGig.owner.id),
    price: demoGig.price,
    daysToMake: demoGig.daysToMake,
    createdAt: demoGig.createdAt,
  }))

  for (const slug of categorySlugs) {
    const category = bank.categories[slug]
    const sellers = sellersByCategory[slug]
    const titles = random.shuffle(category.titles).slice(0, random.int(16, category.titles.length))

    titles.forEach((title, idx) => {
      const key = `market-${slug}-${idx + 1}`
      const id = toUuid(key)
      const owner = sellers[idx % sellers.length]
      const priceRange = category.maxPrice - category.minPrice
      const price = Math.round((category.minPrice + priceRange * random.next() ** 2) / 5) * 5
      const daysToMake = Math.max(1, Math.round(category.maxDays * random.next() ** 1.5))
      const createdAt = random.int(MARKET_START - 180 * DAY, MARKET_END - 60 * DAY)
      const service = title.replace(/^I will /, '')

      gigs.push({
        id,
        ownerId: owner.id,
        categorySlug: slug,
        title,
        description: `${random.pick(bank.descriptionOpenings)}\n\nIn this gig I will ${service}. ${random.pick(bank.descriptionPromises)}`,
        images: [1, 2, 3].map((imgIdx) => `https://picsum.photos/seed/${key}-${imgIdx}/800/500`),
        tags: random.shuffle(category.tags).slice(0, 3),
        status: 'ACTIVE',
        createdAt: new Date(createdAt),
      })

      for (const { priceFactor, extraDays, ...tierFields } of PACKAGE_TIERS) {
        packages.push({
          id: toUuid(`${key}-${tierFields.tier}`),
          gigId: id,
          ...tierFields,
          price: roundToCents(price * priceFactor),
          daysToMake: daysToMake + extraDays,
        })
      }

      ratedGigs.push({
        key,
        id,
        categorySlug: slug,
        ownerId: owner.id,
        price,
        daysToMake,
        createdAt,
      })
    })
  }

  const topGigIds = new Set(
    categorySlugs.flatMap((slug) =>
      random
        .shuffle(ratedGigs.filter((gig) => gig.categorySlug === slug))
        .slice(0, TOP_GIGS_PER_CATEGORY)
        .map((gig) => gig.id),
    ),
  )

  const orders = []
  const reviews = []

  for (const gig of ratedGigs) {
    const isTopGig = topGigIds.has(gig.id)
    const fullCount = isTopGig ? random.int(1000, 1600) : Math.round(8 * 55 ** random.next())
    const count = Math.max(1, Math.round(fullCount * reviewScale))
    const quality = isTopGig ? 4.8 + random.next() * 0.18 : 4.6 + random.next() * 0.38
    const ratings = buildRatings(count, quality, random)
    const firstReviewAt = Math.max(gig.createdAt + (gig.daysToMake + 1) * DAY, MARKET_START)

    ratings.forEach((rating, idx) => {
      const key = `${gig.key}-market-review-${idx + 1}`
      const buyer = random.pick(buyers)
      const reviewedAt = random.int(firstReviewAt, MARKET_END)
      const deliveredAt = reviewedAt - DAY
      const createdAt = deliveredAt - gig.daysToMake * DAY
      const orderId = toUuid(`order-${key}`)

      orders.push({
        id: orderId,
        buyerId: buyer.id,
        sellerId: gig.ownerId,
        gigId: gig.id,
        packageId: toUuid(`${gig.key}-BASIC`),
        ...calcOrderTotal(gig.price),
        status: 'COMPLETED',
        createdAt: new Date(createdAt),
        startedAt: new Date(createdAt),
        dueAt: new Date(createdAt + gig.daysToMake * DAY),
        deliveredAt: new Date(deliveredAt),
        completedAt: new Date(reviewedAt),
      })

      reviews.push({
        id: toUuid(key),
        orderId,
        gigId: gig.id,
        reviewerId: buyer.id,
        rating,
        text: buildReviewText(bank.reviews[rating], random),
        createdAt: new Date(reviewedAt),
      })
    })
  }

  return {
    users: [...buyers, ...Object.values(sellersByCategory).flat()],
    gigs,
    packages,
    orders,
    reviews,
  }
}

function buildRatings(count, quality, random) {
  const threeShare = Math.min(0.03, (5 - quality) / 4)
  const fourShare = 5 - quality - 2 * threeShare
  const threes = Math.floor(count * threeShare)
  const fours = Math.floor(count * fourShare)
  const ratings = Array.from({ length: count }, (_, idx) => {
    if (idx < threes) return 3
    if (idx < threes + fours) return 4
    return 5
  })
  return random.shuffle(ratings)
}

function buildReviewText(sentences, random) {
  const [first, second] = random.shuffle(sentences)
  return random.next() < 0.5 ? first : `${first} ${second}`
}
