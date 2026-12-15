export const SERVICE_FEE_RATE = 0.055
// A higher quantity overflows DECIMAL(10, 2) in the database
export const MAX_ORDER_QUANTITY = 100

export function roundToCents(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

export function calcOrderTotal(packageOrPrice, quantity = 1, extras = []) {
  const isPackage = typeof packageOrPrice === 'object' && packageOrPrice !== null
  const packagePrice = isPackage ? packageOrPrice.price : packageOrPrice
  const safeQuantity = Math.min(MAX_ORDER_QUANTITY, Math.max(1, Math.floor(Number(quantity) || 1)))
  const extrasPrice = extras.reduce((sum, extra) => sum + Number(extra.price || 0), 0)
  const roundedPrice = roundToCents(Number(packagePrice) * safeQuantity + extrasPrice)
  const serviceFee = roundToCents(roundedPrice * SERVICE_FEE_RATE)

  const totals = {
    price: roundedPrice,
    serviceFee,
    total: roundToCents(roundedPrice + serviceFee),
  }

  if (!isPackage) return totals

  return {
    ...totals,
    daysToMake:
      Number(packageOrPrice.daysToMake || 0) +
      extras.reduce((sum, extra) => sum + Number(extra.extraDays || 0), 0),
  }
}

const wholePriceFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const centsPriceFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatPrice(value, { withCents = false } = {}) {
  if (value === null || value === undefined || value === '') return '—'
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '—'
  const rounded = roundToCents(amount)
  const formatter =
    withCents || !Number.isInteger(rounded) ? centsPriceFormatter : wholePriceFormatter
  return formatter.format(rounded)
}
