import { createHandler } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import { buildGigWhere } from '../_lib/gig-filter.js'

// GET /api/gigs/filter-options?txt=&category= – the Seller details panel's lists (#144):
// the languages and countries of the sellers of the matching ACTIVE gigs, each with its
// number of gigs, the most common first
export default createHandler({
  async GET(req, res) {
    const { txt, category } = req.query
    const gigs = await prisma.gig.findMany({
      where: { ...buildGigWhere({ txt, category }), status: 'ACTIVE' },
      select: { owner: { select: { languages: true, country: true } } },
    })

    return res.status(200).json({
      languages: countByValue(gigs.flatMap(({ owner }) => owner.languages)),
      countries: countByValue(gigs.map(({ owner }) => owner.country).filter(Boolean)),
    })
  },
})

// ['English', 'Hebrew', 'English'] → [{ value: 'English', count: 2 }, { value: 'Hebrew', count: 1 }]
export function countByValue(values) {
  const counts = new Map()
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1))
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
}
