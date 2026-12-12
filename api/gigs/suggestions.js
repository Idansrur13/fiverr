import { createHandler } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'

const MIN_LENGTH = 2
const MAX_SUGGESTIONS = 8
// The most gigs read for one request: the DB already filters them, this only caps the work
const MAX_SOURCE_GIGS = 200
// Short words that make a poor search phrase on their own or at the edge of one
const STOP_WORDS = new Set(
  'a an and as at by for from in into my of on or our the to up with you your will i it its'.split(
    ' ',
  ),
)

// GET /api/gigs/suggestions?txt= – what the search box suggests while typing, like fiverr.com:
// up to 8 phrases from the titles and tags of ACTIVE gigs, matching the text from the start of
// a word (several words too: "web dev"), no duplicates, case-insensitive, the ones that start
// with the text first. Under 2 characters → [].
export default createHandler({
  async GET(req, res) {
    const txt = normalize(req.query.txt)
    if (txt.length < MIN_LENGTH) return res.status(200).json([])

    // The DB returns only the gigs whose title or one of whose tags contains the text
    // (the exact word-start match is done below, on these few rows)
    const pattern = `%${escapeLike(txt)}%`
    const gigs = await prisma.$queryRaw`
      SELECT "title", "tags"
      FROM "Gig"
      WHERE "status" = 'ACTIVE'::"GigStatus"
        AND ("title" ILIKE ${pattern}
          OR EXISTS (SELECT 1 FROM unnest("tags") AS "tag" WHERE "tag" ILIKE ${pattern}))
      LIMIT ${MAX_SOURCE_GIGS}
    `

    return res.status(200).json(buildSuggestions(gigs, txt))
  },
})

// From a title: the words that match the typed phrase (completing its last word), and that
// phrase with the word after it ("logo d" → "logo design"), without stop words.
// A tag that matches is a phrase as it is.
export function buildSuggestions(gigs, typed) {
  const txt = normalize(typed)
  const typedWords = txt.split(' ')
  const counts = new Map()
  const add = (phrase) => counts.set(phrase, (counts.get(phrase) ?? 0) + 1)

  gigs.forEach(({ title, tags = [] }) => {
    tags
      .map(normalize)
      .filter((tag) => findMatches(toWords(tag), typedWords).length)
      .forEach(add)

    const words = toWords(title.replace(/^\s*i will\s+/i, ''))
    findMatches(words, typedWords).forEach((idx) => {
      const end = idx + typedWords.length
      const phrase = words.slice(idx, end)
      if (STOP_WORDS.has(phrase.at(-1)) || STOP_WORDS.has(phrase[0])) return
      add(phrase.join(' '))
      const next = words[end]
      if (next && !STOP_WORDS.has(next)) add([...phrase, next].join(' '))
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

// Where the typed words start in `words`: every word but the last must be equal, and the last
// one must start a word ("lo" matches "logo", not "develop")
function findMatches(words, typedWords) {
  const matches = []
  for (let idx = 0; idx + typedWords.length <= words.length; idx++) {
    const isMatch = typedWords.every((typedWord, offset) => {
      const word = words[idx + offset]
      return offset === typedWords.length - 1 ? word.startsWith(typedWord) : word === typedWord
    })
    if (isMatch) matches.push(idx)
  }
  return matches
}

function toWords(text) {
  return normalize(text).split(' ').filter(Boolean)
}

// Lower case, one space between words, no punctuation around them
function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9+#&\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// The text goes into ILIKE as a value; % and _ in it must not act as wildcards
function escapeLike(text) {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`)
}
