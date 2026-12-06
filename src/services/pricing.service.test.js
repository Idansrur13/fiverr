import { describe, it, expect } from 'vitest'
import {
  calcOrderTotal,
  MAX_ORDER_QUANTITY,
  roundToCents,
} from '../../shared/pricing.service'

describe('pricingService', () => {
  it('calcOrderTotal adds a 5.5% service fee', () => {
    expect(calcOrderTotal(100)).toEqual({ price: 100, serviceFee: 5.5, total: 105.5 })
  })

  it('multiplies the package price by the quantity and adds the extras', () => {
    expect(
      calcOrderTotal(
        { price: 100, daysToMake: 3 },
        2,
        [{ price: 15, extraDays: 1 }, { price: 25, extraDays: 0 }],
      ),
    ).toEqual({ price: 240, serviceFee: 13.2, total: 253.2, daysToMake: 4 })
  })

  it('adds the extra days to the delivery time', () => {
    expect(
      calcOrderTotal({ price: 80, daysToMake: 5 }, 1, [{ price: 10, extraDays: 2 }]),
    ).toMatchObject({ price: 90, daysToMake: 7 })
  })

<<<<<<< HEAD
  it('does not add a delivery time of zero to numeric package pricing', () => {
    expect(calcOrderTotal(100)).not.toHaveProperty('daysToMake')
  })

  it('limits quantities to the supported maximum', () => {
    expect(MAX_ORDER_QUANTITY).toBe(100)
    expect(calcOrderTotal({ price: 10, daysToMake: 2 }, 101)).toMatchObject({
      price: 1000,
      daysToMake: 2,
    })
  })

=======
>>>>>>> a2264fe7adfd6213e85026cb94fd6c02f1564d99
  it('calcOrderTotal rounds to 2 decimal places', () => {
    expect(calcOrderTotal(19.99)).toEqual({ price: 19.99, serviceFee: 1.1, total: 21.09 })
  })

  it('roundToCents rounds half cents up', () => {
    expect(roundToCents(1.005)).toBe(1.01)
    expect(roundToCents('2.5')).toBe(2.5)
  })
})
