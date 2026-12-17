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
const MAX_REVIEWS_PER_GIG = 1600
const UNRATED_GIG_COUNT = 8
const PERFECT_GIG_COUNT = 8
const LOW_RATING_SHARES = [
  [1, 0.12],
  [2, 0.12],
  [3, 0.2],
]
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
    demoRatings: demoGig.reviews.map(({ rating }) => rating),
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
        demoRatings: [],
      })
    })
  }

  const newestGigIds = [...gigs]
    .sort((gigA, gigB) => gigB.createdAt - gigA.createdAt)
    .map(({ id }) => id)
  const unratedGigIds = new Set(newestGigIds.slice(0, UNRATED_GIG_COUNT))
  const perfectGigIds = new Set(
    newestGigIds.slice(UNRATED_GIG_COUNT, UNRATED_GIG_COUNT + PERFECT_GIG_COUNT),
  )

  const topGigIds = new Set(
    categorySlugs.flatMap((slug) =>
      random
        .shuffle(
          ratedGigs.filter(
            ({ id, categorySlug }) =>
              categorySlug === slug && !unratedGigIds.has(id) && !perfectGigIds.has(id),
          ),
        )
        .slice(0, TOP_GIGS_PER_CATEGORY)
        .map((gig) => gig.id),
    ),
  )

  const orders = []
  const reviews = []

  for (const gig of ratedGigs) {
    if (unratedGigIds.has(gig.id)) continue

    const isTopGig = topGigIds.has(gig.id)
    const isPerfectGig = perfectGigIds.has(gig.id)
    const fullCount = pickReviewCount({ isTopGig, isPerfectGig }, random)
    const count = Math.max(1, Math.round(fullCount * reviewScale))
    const targetAvg = isPerfectGig ? 5 : pickTargetAvg(isTopGig, random)
    const ratings = buildRatings(count, targetAvg, gig.demoRatings, random)
    const firstReviewAt = Math.max(gig.createdAt + (gig.daysToMake + 1) * DAY, MARKET_START)

    ratings.forEach((rating, idx) => {
      const key = getReviewKey(gig.key, idx + 1)
      const buyer = random.pick(buyers)
      const reviewedAt = random.int(firstReviewAt, MARKET_END)
      const deliveredAt = reviewedAt - DAY
      const createdAt = deliveredAt - gig.daysToMake * DAY
      const orderId = getOrderId(key)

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
    gigKeys: ratedGigs.map(({ key }) => key),
    users: [...buyers, ...Object.values(sellersByCategory).flat()],
    gigs,
    packages,
    orders,
    reviews,
  }
}

export function getMarketOrderIds(gigKeys) {
  const orderIds = new Set()
  for (const gigKey of gigKeys) {
    for (let number = 1; number <= MAX_REVIEWS_PER_GIG; number++) {
      orderIds.add(getOrderId(getReviewKey(gigKey, number)))
    }
  }
  return orderIds
}

function getReviewKey(gigKey, number) {
  return `${gigKey}-market-review-${number}`
}

function getOrderId(reviewKey) {
  return toUuid(`order-${reviewKey}`)
}

function pickReviewCount({ isTopGig, isPerfectGig }, random) {
  if (isTopGig) return random.int(1000, MAX_REVIEWS_PER_GIG)
  if (isPerfectGig) return random.int(3, 9)
  return Math.round(8 * 55 ** random.next())
}

function pickTargetAvg(isTopGig, random) {
  if (isTopGig) return 4.35 + random.next() * 0.55
  const chance = random.next()
  if (chance < 0.8) return 4.5 + random.next() * 0.4
  if (chance < 0.95) return 4.25 + random.next() * 0.25
  return 4.07 + random.next() * 0.18
}

function buildRatings(count, targetAvg, demoRatings, random) {
  const demoLostStars = demoRatings.reduce((total, rating) => total + 5 - rating, 0)
  const totalLostStars = Math.round((count + demoRatings.length) * (5 - targetAvg))
  const lostStars = Math.max(0, totalLostStars - demoLostStars)

  const ratings = []
  let starsLeft = lostStars
  for (const [rating, share] of LOW_RATING_SHARES) {
    const starsPerReview = 5 - rating
    const wanted = Math.floor((lostStars * share) / starsPerReview + random.next())
    const amount = Math.min(wanted, Math.floor(starsLeft / starsPerReview), count - ratings.length)
    ratings.push(...Array(amount).fill(rating))
    starsLeft -= amount * starsPerReview
  }
  ratings.push(...Array(Math.min(starsLeft, count - ratings.length)).fill(4))

  return random.shuffle([...ratings, ...Array(count - ratings.length).fill(5)])
}

function buildReviewText(sentences, random) {
  const [first, second] = random.shuffle(sentences)
  return random.next() < 0.5 ? first : `${first} ${second}`
}
