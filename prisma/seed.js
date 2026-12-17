import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'
import { categoryService } from '../src/services/category.service.js'
import { buildSeedData, loadDemoGigs, toUuid } from './seed-data.js'
import { buildMarketData, getMarketOrderIds } from './seed-market.js'

const CHUNK_SIZE = 1000
const MARKET_TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 10 * 60_000 }

// Upsert by id everywhere, so running the seed again updates rows instead of duplicating them
function upsertById(model, rows) {
  return rows.map(({ id, ...data }) =>
    model.upsert({ where: { id }, update: data, create: { id, ...data } }),
  )
}

export async function seed(prisma, demoGigs = loadDemoGigs(), { market } = {}) {
  await prisma.$transaction(
    // Only the DB's columns: the category page's tagline and searches live in the front
    categoryService.getCategories().map(({ name, slug }) =>
      prisma.category.upsert({
        where: { slug },
        update: { name },
        create: { name, slug },
      }),
    ),
  )
  const categories = await prisma.category.findMany({ select: { id: true, slug: true } })
  const categoryIdBySlug = Object.fromEntries(categories.map(({ id, slug }) => [slug, id]))

  const { users, gigs, packages, extras, orders, reviews } = buildSeedData(demoGigs)
  const marketData = market === true ? buildMarketData(demoGigs) : market
  const seedUserIds = new Set([...users, ...(marketData?.users ?? [])].map(({ id }) => id))

  const unknownSlugs = [...new Set(gigs.map(({ categorySlug }) => categorySlug))].filter(
    (slug) => !categoryIdBySlug[slug],
  )
  if (unknownSlugs.length) throw new Error(`Unknown gig categories: ${unknownSlugs.join(', ')}`)

  const claimedGigIds = await findClaimedGigIds(
    prisma,
    [...gigs, ...(marketData?.gigs ?? [])],
    seedUserIds,
  )
  const claimedOrderIds = await findClaimedOrderIds(prisma, orders, seedUserIds, claimedGigIds)
  const isOwnGig = ({ id, gigId = id }) => !claimedGigIds.has(gigId)
  const isOwnOrder = ({ id, gigId, orderId = id }) =>
    !claimedGigIds.has(gigId) && !claimedOrderIds.has(orderId)

  await prisma.$transaction([
    ...upsertById(prisma.user, users),
    ...upsertById(
      prisma.gig,
      gigs.filter(isOwnGig).map(({ categorySlug, ...gig }) => ({
        ...gig,
        categoryId: categoryIdBySlug[categorySlug],
      })),
    ),
    ...upsertById(prisma.package, packages.filter(isOwnGig)),
    ...upsertById(prisma.gigExtra, extras.filter(isOwnGig)),
    ...upsertById(prisma.order, orders.filter(isOwnOrder)),
    ...upsertById(prisma.review, reviews.filter(isOwnOrder)),
  ])

  if (marketData) {
    await seedMarket(prisma, marketData, { categoryIdBySlug, seedUserIds, claimedGigIds })
  }
}

async function findClaimedGigIds(prisma, gigs, seedUserIds) {
  const claimedGigs = await prisma.gig.findMany({
    where: { id: { in: gigs.map(({ id }) => id) }, ownerId: { notIn: [...seedUserIds] } },
    select: { id: true },
  })
  return new Set(claimedGigs.map(({ id }) => id))
}

async function findClaimedOrderIds(prisma, orders, seedUserIds, claimedGigIds) {
  const gigIds = [...new Set(orders.map(({ gigId }) => gigId))]
  const orderIds = new Set(orders.map(({ id }) => id))
  const existingOrders = await findOrdersOfGigs(prisma, gigIds)
  return new Set(
    existingOrders
      .filter((order) => orderIds.has(order.id) && isClaimed(order, seedUserIds, claimedGigIds))
      .map(({ id }) => id),
  )
}

function findOrdersOfGigs(prisma, gigIds) {
  return prisma.order.findMany({
    where: { gigId: { in: gigIds } },
    select: {
      id: true,
      gigId: true,
      buyerId: true,
      sellerId: true,
      review: { select: { reviewerId: true } },
    },
  })
}

function isClaimed({ gigId, buyerId, sellerId, review }, seedUserIds, claimedGigIds) {
  const userIds = [buyerId, sellerId, review?.reviewerId ?? buyerId]
  return claimedGigIds.has(gigId) || userIds.some((id) => !seedUserIds.has(id))
}

async function seedMarket(
  prisma,
  { gigKeys, users, gigs, packages, orders, reviews },
  { categoryIdBySlug, seedUserIds, claimedGigIds },
) {
  const takenUsernames = await prisma.user.findMany({
    where: {
      username: { in: users.map(({ username }) => username) },
      id: { notIn: users.map(({ id }) => id) },
    },
    select: { username: true },
  })
  const taken = new Set(takenUsernames.map(({ username }) => username))
  await createManyInChunks(
    prisma.user,
    users.map((user) =>
      taken.has(user.username)
        ? { ...user, username: `${user.username}_${user.id.slice(0, 6)}` }
        : user,
    ),
  )
  await createManyInChunks(
    prisma.gig,
    gigs.map(({ categorySlug, ...gig }) => ({
      ...gig,
      categoryId: categoryIdBySlug[categorySlug],
    })),
  )
  await createManyInChunks(
    prisma.package,
    packages.filter(({ gigId }) => !claimedGigIds.has(gigId)),
  )

  await prisma.$transaction(async (tx) => {
    const marketOrderIds = getMarketOrderIds(gigKeys)
    const gigIds = gigKeys.map((gigKey) => toUuid(gigKey))
    const oldOrders = (await findOrdersOfGigs(tx, gigIds)).filter(({ id }) =>
      marketOrderIds.has(id),
    )
    const keptOrderIds = new Set()
    const replacedOrderIds = []
    oldOrders.forEach((order) => {
      if (isClaimed(order, seedUserIds, claimedGigIds)) keptOrderIds.add(order.id)
      else replacedOrderIds.push(order.id)
    })
    const isReplaceable = ({ id, gigId, orderId = id }) =>
      !claimedGigIds.has(gigId) && !keptOrderIds.has(orderId)

    await deleteManyInChunks(tx.order, replacedOrderIds)
    await createManyInChunks(tx.order, orders.filter(isReplaceable))
    await createManyInChunks(tx.review, reviews.filter(isReplaceable))
  }, MARKET_TRANSACTION_OPTIONS)
}

async function deleteManyInChunks(model, ids) {
  for (let start = 0; start < ids.length; start += CHUNK_SIZE) {
    await model.deleteMany({ where: { id: { in: ids.slice(start, start + CHUNK_SIZE) } } })
  }
}

async function createManyInChunks(model, rows) {
  for (let start = 0; start < rows.length; start += CHUNK_SIZE) {
    await model.createMany({
      data: rows.slice(start, start + CHUNK_SIZE),
      skipDuplicates: true,
    })
  }
}

function isRunFromCli() {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
  } catch {
    return false
  }
}

// Runs only from the command line (`npm run db:seed`), not when a test imports `seed`
if (isRunFromCli()) {
  const prisma = new PrismaClient()
  seed(prisma, loadDemoGigs(), { market: true })
    .catch((err) => {
      process.stderr.write(`${err.stack}\n`)
      process.exitCode = 1
    })
    .finally(() => prisma.$disconnect())
}
