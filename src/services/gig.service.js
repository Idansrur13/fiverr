import { httpService } from './http.service'
import { storageService } from './storage.service'
import { reviewService } from './review.service'

const STORAGE_KEY = 'gigDB'
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
  getTopSellers,
  getSuggestions,
  getPriceRanges,
  getFilterOptions,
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

  return gigs
    .filter(
      (gig) =>
        (!search || gig.title.toLowerCase().includes(search)) &&
        (!category || gig.category === category) &&
        (!minPrice || gig.price >= +minPrice) &&
        (!maxPrice || gig.price <= +maxPrice) &&
        (!daysToMake || gig.daysToMake <= +daysToMake),
    )
    .map(reviewService.addRating)
}

const EXPLORE_PARAMS = [
  'txt',
  'category',
  'minPrice',
  'maxPrice',
  'daysToMake',
  'level',
  'language',
  'country',
  'sortBy',
  'page',
]

// Explore: one sorted page + the total, from GET /api/gigs (the server filters, sorts and pages)
function queryPage(filterBy = {}) {
  return httpService.get('gigs', getApiParams(filterBy, EXPLORE_PARAMS))
}

// The home page's Business essentials (#199): the sellers of the best rated gigs in a category
// (GET /api/gigs, sortBy=recommended = the average rating weighted by the reviews count). A seller
// with several gigs counts once, with their best gig's rating and reviews count.
async function getTopSellers(category, count = 3) {
  const { gigs } = await queryPage({ category, sortBy: 'recommended' })
  const sellers = []
  const sellerIds = new Set()
  for (const gig of gigs) {
    if (sellers.length === count) break
    if (sellerIds.has(gig.owner.id)) continue
    sellerIds.add(gig.owner.id)
    sellers.push({
      ...gig.owner,
      // A seller without a photo shows their gig's first image
      imgUrl: gig.owner.imgUrl || gig.images?.[0] || '',
      rating: gig.rating,
      reviewsCount: gig.reviewsCount,
    })
  }
  return sellers
}

// Only the filter keys the API reads, without empty values
function getApiParams(filterBy, keys) {
  const params = {}
  keys.forEach((key) => {
    const value = String(filterBy[key] ?? '').trim()
    if (value) params[key] = value
  })
  return params
}

// A DB gig (a UUID, e.g. from Explore) comes from GET /api/gigs/[id]. A demo id (g101) still
// comes from the local demo data, for the pages that aren't on the API yet.
function getById(gigId) {
  if (UUID_REGEX.test(gigId)) return httpService.get(`gigs/${gigId}`)
  return storageService.get(STORAGE_KEY, gigId).then(reviewService.addRating)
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

// The Budget panel's Value / Mid-range / High-end from GET /api/gigs/price-ranges: the same
// search, category and delivery time as the results, without the price limits
function getPriceRanges(filterBy = {}) {
  return httpService.get(
    'gigs/price-ranges',
    getApiParams(filterBy, ['txt', 'category', 'daysToMake']),
  )
}

// The Seller details panel's languages and countries with their gig counts
function getFilterOptions(filterBy = {}) {
  return httpService.get('gigs/filter-options', getApiParams(filterBy, ['txt', 'category']))
}

// What the search box suggests while typing (GET /api/gigs/suggestions)
function getSuggestions(txt) {
  return httpService.get('gigs/suggestions', { txt })
}

function getDefaultFilter() {
  return {
    txt: '',
    category: '',
    minPrice: '',
    maxPrice: '',
    daysToMake: '',
    // Seller details (#144), comma separated lists
    level: '',
    language: '',
    country: '',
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
