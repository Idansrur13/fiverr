import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import suggestionsHandler, { buildSuggestions } from '../../api/gigs/suggestions.js'
import { prisma } from '../../api/_lib/prisma.js'
import { seed } from '../../prisma/seed.js'
import { loadDemoGigs, toUuid } from '../../prisma/seed-data.js'
import { clearSeededTables, createMockReq, createMockRes } from './helpers.js'

const demoGigs = loadDemoGigs()
const PAUSED_GIG_ID = toUuid('test-paused-suggestions-gig')

async function getSuggestions(txt) {
  const res = createMockRes()
  await suggestionsHandler(createMockReq({ method: 'GET', query: { txt } }), res)
  expect(res.statusCode).toBe(200)
  return res.body
}

beforeAll(async () => {
  await clearSeededTables(prisma)
  await seed(prisma, demoGigs)
  const activeGig = await prisma.gig.findUnique({ where: { id: toUuid(demoGigs[0].id) } })
  // A paused gig with a tag nobody else has: it must never be suggested
  await prisma.gig.create({
    data: {
      id: PAUSED_GIG_ID,
      ownerId: activeGig.ownerId,
      categoryId: activeGig.categoryId,
      title: 'I will design a zebra pattern',
      description: 'Not available right now',
      images: [],
      tags: ['zebra pattern'],
      status: 'PAUSED',
    },
  })
})

afterAll(async () => {
  await clearSeededTables(prisma)
  await prisma.$disconnect()
})

describe('GET /api/gigs/suggestions', () => {
  it('returns suggestions from titles and tags of active gigs', async () => {
    const suggestions = await getSuggestions('LOGO')

    expect(suggestions.length).toBeGreaterThan(0)
    expect(suggestions.length).toBeLessThanOrEqual(8)
    expect(new Set(suggestions).size).toBe(suggestions.length)
    suggestions.forEach((suggestion) => expect(suggestion).toContain('logo'))
    // A paused gig is never a source
    expect(await getSuggestions('zebra')).toEqual([])

    // A tag is suggested as it is
    expect(
      buildSuggestions([{ title: 'I will draw', tags: ['Logo Design', 'icons'] }], 'logo'),
    ).toEqual(['logo design'])
  })

  it('puts suggestions that start with the text first', async () => {
    const suggestions = await getSuggestions('logo')
    const firstOther = suggestions.findIndex((suggestion) => !suggestion.startsWith('logo'))

    if (firstOther !== -1) {
      suggestions.slice(firstOther).forEach((suggestion) => {
        expect(suggestion.startsWith('logo')).toBe(false)
      })
    }
    expect(suggestions[0].startsWith('logo')).toBe(true)
  })

  it('returns an empty list for less than 2 characters', async () => {
    expect(await getSuggestions('')).toEqual([])
    expect(await getSuggestions('l')).toEqual([])
  })
})
