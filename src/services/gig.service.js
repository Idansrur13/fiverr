import { httpService } from './http.service'
import { storageService } from './storage.service'

const STORAGE_KEY = 'gigDB'
const PAGE_SIZE = 12

export const PACKAGE_TIERS = ['BASIC', 'STANDARD', 'PREMIUM']
export const GIG_TITLE_MAX_LENGTH = 80
export const GIG_DESCRIPTION_MAX_LENGTH = 1200
export const TAGS_MAX_COUNT = 5
export const FEATURES_MAX_COUNT = 10
const PACKAGE_TITLE_MAX_LENGTH = 80
const PACKAGE_DESCRIPTION_MAX_LENGTH = 300
const MAX_PRICE = 100000
const MAX_DAYS_TO_MAKE = 90
const MAX_REVISIONS = 100

export const gigService = {
  query,
  queryPage,
  getPriceRanges,
  querySellerGigs,
  getSellerGig,
  setSellerGigStatus,
  queryCategories,
  getById,
  save,
  remove,
  getDefaultFilter,
  getEmptyGig,
  getEmptyPackage,
  validateGig,
  validatePackage,
}

async function query(filterBy = {}) {
  const { txt = '', category, minPrice, maxPrice, daysToMake } = filterBy
  const gigs = await storageService.query(STORAGE_KEY)
  const search = txt.trim().toLowerCase()

  return gigs.filter(
    (gig) =>
      (!search || gig.title.toLowerCase().includes(search)) &&
      (!category || gig.category === category) &&
      (!minPrice || gig.price >= +minPrice) &&
      (!maxPrice || gig.price <= +maxPrice) &&
      (!daysToMake || gig.daysToMake <= +daysToMake),
  )
}

// The same sort + paging as GET /api/gigs, so Explore can switch to the API with one line.
// No sortBy = recommended. A page after the last one returns the last page.
async function queryPage(filterBy = {}) {
  const gigs = sortGigs(await query(filterBy), filterBy.sortBy)
  const total = gigs.length
  const pageCount = Math.ceil(total / PAGE_SIZE)
  const page = Math.min(Math.max(parseInt(filterBy.page) || 1, 1), Math.max(pageCount, 1))
  const start = (page - 1) * PAGE_SIZE
  return { gigs: gigs.slice(start, start + PAGE_SIZE), total, page, pageCount }
}

// Ties always end with the newest gig, like the API
function sortGigs(gigs, sortBy) {
  const comparers = {
    recommended: [getAvgRating, (gig) => gig.reviews?.length ?? 0],
    // The demo data has no orders per gig. Every review comes from a completed order
    // (that's how the DB seed builds them), so the reviews count stands in for it.
    'best-selling': [(gig) => gig.reviews?.length ?? 0],
    newest: [],
  }
  const getters = [...(comparers[sortBy] ?? comparers.recommended), (gig) => gig.createdAt ?? 0]

  return [...gigs].sort((a, b) => {
    for (const getValue of getters) {
      const diff = getValue(b) - getValue(a)
      if (diff) return diff
    }
    return 0
  })
}

// A gig with no reviews comes after every rated gig (like NULLS LAST in the API)
function getAvgRating(gig) {
  const reviews = gig.reviews ?? []
  if (!reviews.length) return -1
  return reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
}

function getById(gigId) {
  return storageService.get(STORAGE_KEY, gigId)
}

function querySellerGigs({ status } = {}) {
  return httpService.get('seller/gigs', status ? { status } : undefined)
}

function getSellerGig(gigId) {
  return httpService.get(`seller/gigs/${gigId}`)
}

function setSellerGigStatus(gigId, status) {
  return httpService.patch(`seller/gigs/${gigId}`, { status })
}

function queryCategories() {
  return httpService.get('categories')
}

function save(gig) {
  if (gig.id) return httpService.put(`gigs/${gig.id}`, gig)
  return httpService.post('gigs', gig)
}

function remove(gigId) {
  return httpService.delete(`gigs/${gigId}`)
}

// The Budget panel's Value / Mid-range / High-end, from the prices of the results like
// fiverr.com: the same filter without the price limits, split into thirds.
// Fewer than 3 different prices → null (the panel then shows only Custom).
async function getPriceRanges(filterBy = {}) {
  const gigs = await query({ ...filterBy, minPrice: '', maxPrice: '' })
  const prices = [...new Set(gigs.map((gig) => Math.round(gig.price)))].sort((a, b) => a - b)
  if (prices.length < 3) return null
  const thirdIdx = Math.floor(prices.length / 3)
  return {
    lowMax: prices[thirdIdx],
    highMin: prices[Math.min(thirdIdx * 2, prices.length - 1)],
  }
}

function getDefaultFilter() {
  return {
    txt: '',
    category: '',
    minPrice: '',
    maxPrice: '',
    daysToMake: '',
    sortBy: '',
    page: '',
  }
}

function getEmptyGig() {
  return {
    title: '',
    category: '',
    description: '',
    tags: [],
    images: [],
    status: 'ACTIVE',
    packages: PACKAGE_TIERS.map(getEmptyPackage),
  }
}

function getEmptyPackage(tier) {
  return {
    tier,
    title: '',
    description: '',
    price: '',
    daysToMake: '',
    revisions: 0,
    features: [],
  }
}

function validateGig({ title, category, description, tags }) {
  return {
    title: getTextError(title, 'Title', GIG_TITLE_MAX_LENGTH),
    category: category ? '' : 'Choose a category',
    description: getTextError(description, 'Description', GIG_DESCRIPTION_MAX_LENGTH),
    tags: tags.length > TAGS_MAX_COUNT ? `Add up to ${TAGS_MAX_COUNT} tags` : '',
  }
}

function validatePackage({ title, description, price, daysToMake, revisions }) {
  const maxPriceText = MAX_PRICE.toLocaleString('en-US')
  return {
    title: getTextError(title, 'Name', PACKAGE_TITLE_MAX_LENGTH),
    description:
      description.trim().length > PACKAGE_DESCRIPTION_MAX_LENGTH
        ? `Description must be ${PACKAGE_DESCRIPTION_MAX_LENGTH} characters or less`
        : '',
    price: isNumberInRange(price, 1, MAX_PRICE)
      ? ''
      : `Price must be between 1 and ${maxPriceText}`,
    daysToMake: isNumberInRange(daysToMake, 1, MAX_DAYS_TO_MAKE, true)
      ? ''
      : `Delivery days must be between 1 and ${MAX_DAYS_TO_MAKE}`,
    revisions: isNumberInRange(revisions, 0, MAX_REVISIONS, true)
      ? ''
      : `Revisions must be between 0 and ${MAX_REVISIONS}`,
  }
}

function getTextError(value, label, maxLength) {
  const text = value.trim()
  if (!text) return `${label} is required`
  if (text.length > maxLength) return `${label} must be ${maxLength} characters or less`
  return ''
}

function isNumberInRange(value, min, max, isWholeNumber = false) {
  if (value === '' || value === null || value === undefined) return false
  const number = Number(value)
  if (isWholeNumber && !Number.isInteger(number)) return false
  return number >= min && number <= max
}
