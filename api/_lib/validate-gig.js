import { HttpError } from './http.js'
import { prisma } from './prisma.js'

export const GIG_STATUSES = ['ACTIVE', 'DRAFT', 'PAUSED']
export const PACKAGE_TIERS = ['BASIC', 'STANDARD', 'PREMIUM']

const TITLE_MAX_LENGTH = 80
const DESCRIPTION_MAX_LENGTH = 1200
const TAGS_MAX_COUNT = 5
const IMAGES_MAX_COUNT = 5
const PACKAGE_DESCRIPTION_MAX_LENGTH = 300
const FEATURES_MAX_COUNT = 10
const MAX_PRICE = 100000
const MIN_DAYS_TO_MAKE = 1
const MAX_DAYS_TO_MAKE = 90
const MAX_REVISIONS = 100

export async function validateGig(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'The gig must be a JSON object')
  }

  const { title, category, description = '', tags = [], images = [], status = 'DRAFT' } = body

  if (!GIG_STATUSES.includes(status)) {
    throw new HttpError(400, `status must be one of ${GIG_STATUSES.join(', ')}`)
  }

  return {
    title: getTitle(title, 'title'),
    categoryId: await getCategoryId(category),
    description: getText(description, 'description', DESCRIPTION_MAX_LENGTH),
    tags: [...new Set(getStringList(tags, 'tags', TAGS_MAX_COUNT))],
    images: getStringList(images, 'images', IMAGES_MAX_COUNT),
    status,
    packages: getPackages(body.packages),
  }
}

function getTitle(value, field) {
  const title = typeof value === 'string' ? value.trim() : ''
  if (!title || title.length > TITLE_MAX_LENGTH) {
    throw new HttpError(400, `${field} must be 1-${TITLE_MAX_LENGTH} characters`)
  }
  return title
}

async function getCategoryId(slug) {
  if (typeof slug !== 'string' || !slug) throw new HttpError(400, 'category is required')
  const category = await prisma.category.findUnique({ where: { slug }, select: { id: true } })
  if (!category) throw new HttpError(400, `category "${slug}" does not exist`)
  return category.id
}

function getText(value, field, maxLength) {
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be a string`)
  if (value.trim().length > maxLength) {
    throw new HttpError(400, `${field} must be up to ${maxLength} characters`)
  }
  return value.trim()
}

function getStringList(value, field, maxCount) {
  const isValid =
    Array.isArray(value) &&
    value.length <= maxCount &&
    value.every((item) => typeof item === 'string' && item.trim())
  if (!isValid) throw new HttpError(400, `${field} must be up to ${maxCount} non empty strings`)
  return value.map((item) => item.trim())
}

function getPackages(packages) {
  if (!Array.isArray(packages) || !packages.length || packages.length > PACKAGE_TIERS.length) {
    throw new HttpError(400, `packages must be a list of 1-${PACKAGE_TIERS.length} packages`)
  }

  const tiers = packages.map((pkg) => pkg?.tier)
  if (
    !tiers.every((tier) => PACKAGE_TIERS.includes(tier)) ||
    new Set(tiers).size !== tiers.length
  ) {
    throw new HttpError(400, `every package needs a different tier: ${PACKAGE_TIERS.join(', ')}`)
  }
  if (!tiers.includes('BASIC')) throw new HttpError(400, 'packages must include a BASIC package')

  return packages.map(getPackage)
}

function getPackage({
  tier,
  title,
  description = '',
  price,
  daysToMake,
  revisions = 0,
  features = [],
}) {
  const field = `${tier} package`
  const roundedPrice = typeof price === 'number' ? Math.round(price * 100) / 100 : NaN

  if (!(roundedPrice > 0) || roundedPrice > MAX_PRICE) {
    throw new HttpError(400, `${field} price must be a number above 0 and up to ${MAX_PRICE}`)
  }
  if (!isIntInRange(daysToMake, MIN_DAYS_TO_MAKE, MAX_DAYS_TO_MAKE)) {
    throw new HttpError(
      400,
      `${field} daysToMake must be a whole number between ${MIN_DAYS_TO_MAKE} and ${MAX_DAYS_TO_MAKE}`,
    )
  }
  if (!isIntInRange(revisions, 0, MAX_REVISIONS)) {
    throw new HttpError(
      400,
      `${field} revisions must be a whole number between 0 and ${MAX_REVISIONS}`,
    )
  }

  return {
    tier,
    title: getTitle(title, `${field} title`),
    description: getText(description, `${field} description`, PACKAGE_DESCRIPTION_MAX_LENGTH),
    price: roundedPrice,
    daysToMake,
    revisions,
    features: getStringList(features, `${field} features`, FEATURES_MAX_COUNT),
  }
}

function isIntInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max
}
