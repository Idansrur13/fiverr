import { describe, it, expect } from 'vitest'
import { calcOrderTotal, roundToCents } from '../../shared/pricing.service'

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

  it('roundToCents rounds half cents up', () => {
    expect(roundToCents(1.005)).toBe(1.01)
    expect(roundToCents('2.5')).toBe(2.5)
  })
})
