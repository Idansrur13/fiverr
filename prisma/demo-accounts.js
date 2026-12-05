import { PrismaClient } from '@prisma/client'
import { parseArgs } from 'node:util'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { calcOrderTotal } from '../shared/pricing.service.js'
import { DEMO_SELLER_ID, toUuid } from './seed-data.js'

const DAY = 24 * 60 * 60 * 1000

export const DEMO_ORDER_DATES = {
  PENDING: { createdDaysAgo: 0, dueInDays: 3 },
  IN_PROGRESS: { createdDaysAgo: 2, dueInDays: 2 },
  DELIVERED: { createdDaysAgo: 5, dueInDays: 1, deliveredDaysAgo: 1 },
  COMPLETED: { createdDaysAgo: 12, dueInDays: -7, deliveredDaysAgo: 8 },
  CANCELLED: { createdDaysAgo: 20, dueInDays: -15 },
}

async function findSignedUpUser(prisma, username, role) {
  const user = await prisma.user.findUnique({ where: { username } })
  if (!user) {
    throw new Error(
      `No user "${username}" for the demo ${role}. Join on the site with this account and sign in once, then run again`,
    )
  }
  return user
}

export async function linkDemoAccounts(
  prisma,
  { seller: sellerUsername, buyer: buyerUsername },
  now = Date.now(),
) {
  if (!sellerUsername || !buyerUsername || sellerUsername === buyerUsername) {
    throw new Error('Give two different usernames: --seller <username> --buyer <username>')
  }
  const seller = await findSignedUpUser(prisma, sellerUsername, 'seller')
  const buyer = await findSignedUpUser(prisma, buyerUsername, 'buyer')
  const seededSeller = await prisma.user.findUnique({ where: { id: toUuid(DEMO_SELLER_ID) } })
  if (!seededSeller) throw new Error('Run the seed first (npm run db:seed)')

  await prisma.$transaction([
    prisma.gig.updateMany({ where: { ownerId: seededSeller.id }, data: { ownerId: seller.id } }),
    prisma.order.updateMany({
      where: { sellerId: seededSeller.id },
      data: { sellerId: seller.id },
    }),
    prisma.user.update({
      where: { id: seller.id },
      data: {
        isSeller: true,
        level: seededSeller.level,
        about: seller.about ?? seededSeller.about,
        country: seller.country ?? seededSeller.country,
        languages: seller.languages.length ? seller.languages : seededSeller.languages,
      },
    }),
  ])

  const gigs = await prisma.gig.findMany({
    where: { ownerId: seller.id, status: 'ACTIVE' },
    include: { packages: { where: { tier: 'BASIC' } } },
    orderBy: { createdAt: 'asc' },
  })
  const sellableGigs = gigs.filter((gig) => gig.packages.length)
  if (!sellableGigs.length)
    throw new Error(`${sellerUsername} has no active gig with a basic package`)

  const orders = Object.entries(DEMO_ORDER_DATES).map(([status, dates], idx) => {
    const gig = sellableGigs[idx % sellableGigs.length]
    const [basic] = gig.packages
    const data = {
      buyerId: buyer.id,
      sellerId: seller.id,
      gigId: gig.id,
      packageId: basic.id,
      ...calcOrderTotal(Number(basic.price)),
      status,
      createdAt: new Date(now - dates.createdDaysAgo * DAY),
      dueAt: new Date(now + dates.dueInDays * DAY),
      deliveredAt:
        dates.deliveredDaysAgo === undefined ? null : new Date(now - dates.deliveredDaysAgo * DAY),
    }
    const id = toUuid(`demo-order-${status}`)
    return prisma.order.upsert({ where: { id }, update: data, create: { id, ...data } })
  })
  await prisma.$transaction(orders)

  return { seller, buyer, gigsCount: gigs.length, ordersCount: orders.length }
}

function isRunFromCli() {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
  } catch {
    return false
  }
}

if (isRunFromCli()) {
  const { values } = parseArgs({
    options: { seller: { type: 'string' }, buyer: { type: 'string' } },
  })
  const prisma = new PrismaClient()
  linkDemoAccounts(prisma, values)
    .then(({ seller, buyer, gigsCount, ordersCount }) => {
      process.stdout.write(
        `${seller.username} now sells ${gigsCount} gigs, ${buyer.username} has ${ordersCount} demo orders\n`,
      )
    })
    .catch((err) => {
      process.stderr.write(`${err.message}\n`)
      process.exitCode = 1
    })
    .finally(() => prisma.$disconnect())
}
