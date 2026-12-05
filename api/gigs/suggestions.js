import { createHandler } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'

const MIN_LENGTH = 2
const MAX_SUGGESTIONS = 8
// Short words that make a poor search phrase on their own or at the edge of one
const STOP_WORDS = new Set(
  'a an and as at by for from in into my of on or our the to up with you your will i it its'.split(
    ' ',
  ),
)

// GET /api/gigs/suggestions?txt= – what the search box suggests while typing, like fiverr.com:
// up to 8 phrases from the titles and tags of ACTIVE gigs that contain the text, no duplicates,
// case-insensitive, the ones that start with the text first. Under 2 characters → [].
export default createHandler({
  async GET(req, res) {
    const txt = String(req.query.txt ?? '')
      .trim()
      .toLowerCase()
    if (txt.length < MIN_LENGTH) return res.status(200).json([])

    const gigs = await prisma.gig.findMany({
      where: {
        status: 'ACTIVE',
        OR: [
          { title: { contains: txt, mode: 'insensitive' } },
          { NOT: { tags: { isEmpty: true } } },
        ],
      },
      select: { title: true, tags: true },
    })

    return res.status(200).json(buildSuggestions(gigs, txt))
  },
})

// A title gives the word that contains the text, and the two-word phrases around it
// ("minimalist logo", "logo animation"), without stop words. A tag is a phrase as it is.
export function buildSuggestions(gigs, txt) {
  const counts = new Map()
  const add = (phrase) => counts.set(phrase, (counts.get(phrase) ?? 0) + 1)

  gigs.forEach(({ title, tags = [] }) => {
    tags
      .map((tag) => tag.trim().toLowerCase())
      .filter((tag) => tag.includes(txt))
      .forEach(add)

    const words = title
      .toLowerCase()
      .replace(/^i will\s+/, '')
      .split(/[^a-z0-9+#&]+/)
      .filter(Boolean)
    words.forEach((word, idx) => {
      if (!word.includes(txt) || STOP_WORDS.has(word)) return
      add(word)
      const prev = words[idx - 1]
      const next = words[idx + 1]
      if (prev && !STOP_WORDS.has(prev)) add(`${prev} ${word}`)
      if (next && !STOP_WORDS.has(next)) add(`${word} ${next}`)
    })
  })

  return [...counts.entries()]
    .sort(
      ([a, countA], [b, countB]) =>
        Number(b.startsWith(txt)) - Number(a.startsWith(txt)) ||
        countB - countA ||
        a.length - b.length ||
        a.localeCompare(b),
    )
    .slice(0, MAX_SUGGESTIONS)
    .map(([phrase]) => phrase)
}
