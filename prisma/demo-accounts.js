import { PrismaClient } from '@prisma/client'
import { parseArgs } from 'node:util'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { calcOrderTotal } from '../shared/pricing.service.js'
import { DEMO_SELLER_ID, loadDemoGigs, toUuid } from './seed-data.js'

const DAY = 24 * 60 * 60 * 1000
const ORDER_DATE_FIELDS = ['createdAt', 'startedAt', 'deliveredAt', 'completedAt', 'cancelledAt']

export const DEMO_ORDER_DAYS_AGO = {
  PENDING: { createdAt: 0 },
  IN_PROGRESS: { createdAt: 1, startedAt: 0.5 },
  DELIVERED: { createdAt: 5, startedAt: 4, deliveredAt: 1 },
  COMPLETED: { createdAt: 12, startedAt: 11, deliveredAt: 8, completedAt: 7 },
  CANCELLED: { createdAt: 20, cancelledAt: 19 },
}

export function getDemoOrderId(status) {
  return toUuid(`demo-order-${status}`)
}

function toOrderDates(daysAgo, daysToMake, now) {
  const dates = Object.fromEntries(
    ORDER_DATE_FIELDS.map((field) => [
      field,
      daysAgo[field] === undefined ? null : new Date(now - daysAgo[field] * DAY),
    ]),
  )
  return { ...dates, dueAt: new Date(now + (daysToMake - daysAgo.createdAt) * DAY) }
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
  const seededGigIds = loadDemoGigs()
    .filter(({ owner }) => owner.id === DEMO_SELLER_ID)
    .map(({ id }) => toUuid(id))
  const gigs = await prisma.gig.findMany({
    where: { id: { in: seededGigIds }, packages: { some: { tier: 'BASIC' } } },
    include: { packages: { where: { tier: 'BASIC' } } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  })
  if (!seededSeller || !gigs.length) throw new Error('Run the seed first (npm run db:seed)')

  const demoOrders = Object.entries(DEMO_ORDER_DAYS_AGO).map(([status, daysAgo], idx) => {
    const gig = gigs[idx % gigs.length]
    const [basic] = gig.packages
    return {
      id: getDemoOrderId(status),
      buyerId: buyer.id,
      sellerId: seller.id,
      gigId: gig.id,
      packageId: basic.id,
      ...calcOrderTotal(Number(basic.price)),
      status,
      ...toOrderDates(daysAgo, basic.daysToMake, now),
    }
  })

  await prisma.$transaction([
    prisma.gig.updateMany({
      where: { id: { in: seededGigIds } },
      data: { ownerId: seller.id },
    }),
    prisma.order.updateMany({
      where: { gigId: { in: seededGigIds } },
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
    prisma.review.deleteMany({ where: { orderId: { in: demoOrders.map(({ id }) => id) } } }),
    ...demoOrders.map(({ id, ...data }) =>
      prisma.order.upsert({ where: { id }, update: data, create: { id, ...data } }),
    ),
  ])

  return { seller, buyer, gigsCount: gigs.length, ordersCount: demoOrders.length }
}

function isRunFromCli() {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
  } catch {
    return false
  }
}

function getCliAccounts() {
  const { values } = parseArgs({
    options: { seller: { type: 'string' }, buyer: { type: 'string' } },
  })
  return values
}

if (isRunFromCli()) {
  const prisma = new PrismaClient()
  try {
    const { seller, buyer, gigsCount, ordersCount } = await linkDemoAccounts(
      prisma,
      getCliAccounts(),
    )
    process.stdout.write(
      `${seller.username} now sells ${gigsCount} seeded gigs, ${buyer.username} has ${ordersCount} demo orders\n`,
    )
  } catch (err) {
    process.stderr.write(`${err.message}\n`)
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}
