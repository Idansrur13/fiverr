import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'
import { categoryService } from '../src/services/category.service.js'
import { buildSeedData, loadDemoGigs } from './seed-data.js'
import { buildMarketData } from './seed-market.js'

const CREATE_MANY_CHUNK_SIZE = 1000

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

  const unknownSlugs = [...new Set(gigs.map(({ categorySlug }) => categorySlug))].filter(
    (slug) => !categoryIdBySlug[slug],
  )
  if (unknownSlugs.length) throw new Error(`Unknown gig categories: ${unknownSlugs.join(', ')}`)

  await prisma.$transaction([
    ...upsertById(prisma.user, users),
    ...upsertById(
      prisma.gig,
      gigs.map(({ categorySlug, ...gig }) => ({
        ...gig,
        categoryId: categoryIdBySlug[categorySlug],
      })),
    ),
    ...upsertById(prisma.package, packages),
    ...upsertById(prisma.gigExtra, extras),
    ...upsertById(prisma.order, orders),
    ...upsertById(prisma.review, reviews),
  ])

  if (market) {
    await seedMarket(prisma, market === true ? buildMarketData(demoGigs) : market, categoryIdBySlug)
  }
}

async function seedMarket(prisma, { users, gigs, packages, orders, reviews }, categoryIdBySlug) {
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
  await createManyInChunks(prisma.package, packages)
  await createManyInChunks(prisma.order, orders)
  await createManyInChunks(prisma.review, reviews)
}

async function createManyInChunks(model, rows) {
  for (let start = 0; start < rows.length; start += CREATE_MANY_CHUNK_SIZE) {
    await model.createMany({
      data: rows.slice(start, start + CREATE_MANY_CHUNK_SIZE),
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
