import { describe, it, expect, afterAll } from 'vitest'
import { prisma } from '../../api/_lib/prisma.js'

const APP_TABLES = ['User', 'Category', 'Gig', 'Package', 'Order', 'Review', 'GigExtra']

async function getPublicTables() {
  return prisma.$queryRaw`
    SELECT tablename, rowsecurity
    FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `
}

describe('row level security', () => {
  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('enables row level security on every app table', async () => {
    const tables = await getPublicTables()
    const names = tables.map((table) => table.tablename)

    expect(names).toEqual(expect.arrayContaining(APP_TABLES))
    expect(tables.filter((table) => !table.rowsecurity).map((table) => table.tablename)).toEqual([])
  })

  it('still lets the server read and write the tables', async () => {
    const category = await prisma.category.create({
      data: { name: 'RLS check', slug: `rls-check-${Date.now()}` },
    })

    const found = await prisma.category.findUnique({ where: { id: category.id } })
    await prisma.category.delete({ where: { id: category.id } })

    expect(found.name).toBe('RLS check')
  })
})
