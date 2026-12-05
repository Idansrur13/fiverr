import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { DEMO_SELLER_ID, loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { DEMO_ORDER_DATES, linkDemoAccounts } from '../../prisma/demo-accounts.js'
import { clearSeededTables } from './helpers.js'

const demoGigs = loadDemoGigs()
const seededGigIds = demoGigs
  .filter(({ owner }) => owner.id === DEMO_SELLER_ID)
  .map(({ id }) => toUuid(id))

function createSignedUpUser(username, fullname) {
  return prisma.user.create({
    data: { id: randomUUID(), username, fullname, isSeller: false },
  })
}

describe('demo accounts', () => {
  let seller
  let buyer

  beforeAll(async () => {
    await clearSeededTables(prisma)
    await seed(prisma, demoGigs)
    seller = await createSignedUpUser('demo_seller', 'Dana Demo')
    buyer = await createSignedUpUser('demo_buyer', 'Ben Demo')
    await linkDemoAccounts(prisma, { seller: 'demo_seller', buyer: 'demo_buyer' })
  })

  afterAll(async () => {
    await clearSeededTables(prisma)
    await prisma.$disconnect()
  })

  it('gives the gigs of the seeded seller to the signed up seller', async () => {
    const gigs = await prisma.gig.findMany({ where: { id: { in: seededGigIds } } })
    const updatedSeller = await prisma.user.findUnique({ where: { id: seller.id } })

    expect(gigs).toHaveLength(seededGigIds.length)
    gigs.forEach((gig) => expect(gig.ownerId).toBe(seller.id))
    expect(updatedSeller).toMatchObject({ isSeller: true, fullname: 'Dana Demo' })
  })

  it('creates demo orders in every status for the demo buyer', async () => {
    const orders = await prisma.order.findMany({
      where: { buyerId: buyer.id, sellerId: seller.id },
    })

    expect(orders.map(({ status }) => status).sort()).toEqual(Object.keys(DEMO_ORDER_DATES).sort())
    orders.forEach((order) => expect(seededGigIds).toContain(order.gigId))
  })

  it('updates the same orders when run again', async () => {
    await linkDemoAccounts(prisma, { seller: 'demo_seller', buyer: 'demo_buyer' })

    expect(await prisma.order.count({ where: { buyerId: buyer.id } })).toBe(
      Object.keys(DEMO_ORDER_DATES).length,
    )
  })

  it('asks to sign up first when the user does not exist', async () => {
    await expect(
      linkDemoAccounts(prisma, { seller: 'nobody_here', buyer: 'demo_buyer' }),
    ).rejects.toThrow('Join on the site with this account and sign in once')
  })
})
