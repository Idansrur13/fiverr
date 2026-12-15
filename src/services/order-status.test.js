import { describe, expect, it } from 'vitest'
import { getNextStatuses, isValidStatusTransition } from '../../shared/order-status.js'

describe('order status transitions', () => {
  it('returns only the transitions of the seller or the buyer', () => {
    expect(getNextStatuses('PENDING', 'seller')).toEqual(['IN_PROGRESS', 'CANCELLED'])
    expect(getNextStatuses('IN_PROGRESS', 'seller')).toEqual([])
    expect(getNextStatuses('DELIVERED', 'seller')).toEqual([])
    expect(getNextStatuses('DELIVERED', 'buyer')).toEqual(['COMPLETED', 'IN_PROGRESS'])
    expect(getNextStatuses('PENDING', 'buyer')).toEqual([])
    expect(isValidStatusTransition('PENDING', 'CANCELLED', 'seller')).toBe(true)
    expect(isValidStatusTransition('DELIVERED', 'COMPLETED', 'buyer')).toBe(true)
    expect(isValidStatusTransition('DELIVERED', 'COMPLETED', 'seller')).toBe(false)
  })
})
