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

const priceFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatPrice(value, fallback = '—') {
  const amount = Number(value)
  return Number.isFinite(amount) ? `$${priceFormatter.format(amount)}` : fallback
}
