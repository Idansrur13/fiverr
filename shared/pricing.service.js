export const SERVICE_FEE_RATE = 0.055

export function roundToCents(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

export function calcOrderTotal(price) {
  const roundedPrice = roundToCents(price)
  const serviceFee = roundToCents(roundedPrice * SERVICE_FEE_RATE)

  return {
    price: roundedPrice,
    serviceFee,
    total: roundToCents(roundedPrice + serviceFee),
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
  const formatter = withCents || !Number.isInteger(rounded) ? centsPriceFormatter : wholePriceFormatter
  return formatter.format(rounded)
}
