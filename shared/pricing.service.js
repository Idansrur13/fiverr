export const SERVICE_FEE_RATE = 0.055

export function roundToCents(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

export function calcOrderTotal(packageOrPrice, quantity = 1, extras = []) {
  const isPackage = typeof packageOrPrice === 'object' && packageOrPrice !== null
  const packagePrice = isPackage ? packageOrPrice.price : packageOrPrice
  const safeQuantity = Math.max(1, Math.floor(Number(quantity) || 1))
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
