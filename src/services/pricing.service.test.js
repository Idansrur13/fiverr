import { describe, it, expect } from 'vitest'
import { calcOrderTotal, formatPrice, roundToCents } from '../../shared/pricing.service'

describe('pricingService', () => {
  it('calcOrderTotal adds a 5.5% service fee', () => {
    expect(calcOrderTotal(100)).toEqual({ price: 100, serviceFee: 5.5, total: 105.5 })
  })

  it('calcOrderTotal rounds to 2 decimal places', () => {
    expect(calcOrderTotal(19.99)).toEqual({ price: 19.99, serviceFee: 1.1, total: 21.09 })
  })

  it('calcOrderTotal includes quantity and extras in the price, service fee, total and delivery time', () => {
    expect(
      calcOrderTotal({ price: 100, daysToMake: 3 }, 2, [
        { price: 25, extraDays: 2 },
        { price: 10, extraDays: 1 },
      ]),
    ).toEqual({ price: 235, serviceFee: 12.93, total: 247.93, daysToMake: 6 })
  })

  it('calcOrderTotal multiplies a gig price by the quantity and adds extras when there is no package', () => {
    expect(calcOrderTotal(45, 2, [{ price: 25 }])).toEqual({
      price: 115,
      serviceFee: 6.33,
      total: 121.33,
    })
  })

  it('calcOrderTotal treats a missing or invalid quantity as 1', () => {
    expect(calcOrderTotal(100, 0)).toEqual({ price: 100, serviceFee: 5.5, total: 105.5 })
    expect(calcOrderTotal(100, 'abc')).toEqual({ price: 100, serviceFee: 5.5, total: 105.5 })
  })

  it('roundToCents rounds half cents up', () => {
    expect(roundToCents(1.005)).toBe(1.01)
    expect(roundToCents('2.5')).toBe(2.5)
  })

  it('formats whole prices without cents and with thousands separators', () => {
    expect(formatPrice(1000)).toBe('$1,000')
    expect(formatPrice(25)).toBe('$25')
    expect(formatPrice(1234567)).toBe('$1,234,567')
    expect(formatPrice('1500.00')).toBe('$1,500')
  })

  it('keeps two digits when there are cents', () => {
    expect(formatPrice(16.57)).toBe('$16.57')
    expect(formatPrice(16.5)).toBe('$16.50')
    expect(formatPrice('2057.25')).toBe('$2,057.25')
    expect(formatPrice(19.999)).toBe('$20')
  })

  it('always shows cents with withCents', () => {
    expect(formatPrice(110, { withCents: true })).toBe('$110.00')
    expect(formatPrice('1234.5', { withCents: true })).toBe('$1,234.50')
    expect(formatPrice(0, { withCents: true })).toBe('$0.00')
  })

  it('returns a dash for an invalid value', () => {
    expect(formatPrice(undefined)).toBe('—')
    expect(formatPrice(null)).toBe('—')
    expect(formatPrice('')).toBe('—')
    expect(formatPrice('abc')).toBe('—')
    expect(formatPrice(NaN, { withCents: true })).toBe('—')
    expect(formatPrice(Infinity)).toBe('—')
  })
})
