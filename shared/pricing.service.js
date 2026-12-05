export const SERVICE_FEE_RATE = 0.055

function roundCurrency(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100
}

export function calcOrderTotal(pkgOrGigOrPrice = {}, quantity = 1, selectedExtras = []) {
  if (typeof pkgOrGigOrPrice === 'number' || typeof pkgOrGigOrPrice === 'string') {
    const price = roundCurrency(Number(pkgOrGigOrPrice) || 0)
    const serviceFee = roundCurrency(price * SERVICE_FEE_RATE)
    const total = roundCurrency(price + serviceFee)
    return { price, serviceFee, total, daysToMake: 0 }
  }

  const safeQuantity = Math.max(1, Number(quantity) || 1)
  const basePrice = Number(pkgOrGigOrPrice?.price) || 0
  const baseDays = Number(pkgOrGigOrPrice?.daysToMake) || 0

  const extrasList = Array.isArray(selectedExtras) ? selectedExtras : []
  const extrasPrice = extrasList.reduce((sum, extra) => sum + (Number(extra?.price) || 0), 0)
  const extrasDays = extrasList.reduce((sum, extra) => sum + (Number(extra?.extraDays) || 0), 0)

  const price = roundCurrency(basePrice * safeQuantity + extrasPrice)
  const serviceFee = roundCurrency(price * SERVICE_FEE_RATE)
  const total = roundCurrency(price + serviceFee)
  const daysToMake = baseDays + extrasDays

  return {
    price,
    serviceFee,
    total,
    daysToMake,
  }
}