export const SERVICE_FEE_RATE = 0.055
export const MAX_ORDER_QUANTITY = 100

export function roundToCents(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100
}

export function calcOrderTotal(pkgOrGigOrPrice = {}, quantity = 1, selectedExtras = []) {
  if (typeof pkgOrGigOrPrice === 'number' || typeof pkgOrGigOrPrice === 'string') {
    const price = roundToCents(Number(pkgOrGigOrPrice) || 0)
    const serviceFee = roundToCents(price * SERVICE_FEE_RATE)
    const total = roundToCents(price + serviceFee)
    return { price, serviceFee, total }
  }

  const safeQuantity = Math.min(
    MAX_ORDER_QUANTITY,
    Math.max(1, Math.floor(Number(quantity) || 1)),
  )
  const basePrice = Number(pkgOrGigOrPrice?.price) || 0
  const baseDays = Number(pkgOrGigOrPrice?.daysToMake) || 0

  const extrasList = Array.isArray(selectedExtras) ? selectedExtras : []
  const extrasPrice = extrasList.reduce((sum, extra) => sum + (Number(extra?.price) || 0), 0)
  const extrasDays = extrasList.reduce((sum, extra) => sum + (Number(extra?.extraDays) || 0), 0)

  const price = roundToCents(basePrice * safeQuantity + extrasPrice)
  const serviceFee = roundToCents(price * SERVICE_FEE_RATE)
  const total = roundToCents(price + serviceFee)
  const daysToMake = baseDays + extrasDays

  return {
    price,
    serviceFee,
    total,
    daysToMake,
  }
}