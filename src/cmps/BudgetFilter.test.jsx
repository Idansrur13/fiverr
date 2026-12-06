import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BudgetFilter } from './BudgetFilter'
import { gigService } from '../services/gig.service'
import demoGigs from '../data/gigs.json'

// The ranges gigService.getPriceRanges gives for all the demo gigs
const PRICE_RANGES = { lowMax: 60, highMin: 150 }

function renderBudget(filterChanges = {}, priceRanges = PRICE_RANGES) {
  const onSetFilter = vi.fn()
  const onClose = vi.fn()
  render(
    <BudgetFilter
      filterBy={{ ...gigService.getDefaultFilter(), ...filterChanges }}
      priceRanges={priceRanges}
      onSetFilter={onSetFilter}
      onClose={onClose}
    />,
  )
  return { onSetFilter, onClose }
}

describe('BudgetFilter', () => {
  it('shows the three ranges with their prices and Custom', () => {
    renderBudget()

    expect(screen.getByRole('radio', { name: 'Value Under $60' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Mid-range $60-$149' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'High-end $150 & Above' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Custom' })).toBeInTheDocument()
  })

  it('applies the Value budget range', async () => {
    const user = userEvent.setup()
    const { onSetFilter, onClose } = renderBudget()

    await user.click(screen.getByRole('radio', { name: /Value/ }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    // A cent below Mid-range, so a $60 gig is only in Mid-range
    expect(onSetFilter).toHaveBeenCalledWith({ minPrice: '', maxPrice: '59.99' })
    expect(onClose).toHaveBeenCalled()
  })

  it('applies the Mid-range and High-end ranges as min and max prices', async () => {
    const user = userEvent.setup()
    const { onSetFilter } = renderBudget()

    await user.click(screen.getByRole('radio', { name: /Mid-range/ }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    expect(onSetFilter).toHaveBeenLastCalledWith({ minPrice: '60', maxPrice: '149.99' })
  })

  it('puts a price with cents in exactly one range', async () => {
    const user = userEvent.setup()
    const { onSetFilter } = renderBudget()
    const appliedRanges = []
    for (const name of [/Value/, /Mid-range/, /High-end/]) {
      await user.click(screen.getByRole('radio', { name }))
      await user.click(screen.getByRole('button', { name: 'Apply' }))
      appliedRanges.push(onSetFilter.mock.lastCall[0])
    }
    const prices = [59.5, 59.99, 60, 149.5, 149.99, 150]

    prices.forEach((price) => {
      const matches = appliedRanges.filter(
        ({ minPrice, maxPrice }) =>
          (!minPrice || price >= +minPrice) && (!maxPrice || price <= +maxPrice),
      )
      expect(matches, `$${price}`).toHaveLength(1)
    })
  })

  it('applies a custom Up to budget', async () => {
    const user = userEvent.setup()
    const { onSetFilter, onClose } = renderBudget()

    expect(screen.queryByLabelText('Up to')).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Custom' }))
    // No budget yet, so there's nothing to apply
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()

    await user.type(screen.getByLabelText('Up to'), '80')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(onSetFilter).toHaveBeenCalledWith({ minPrice: '', maxPrice: '80' })
    expect(onClose).toHaveBeenCalled()
  })

  it('opens with the budget from the URL selected', () => {
    renderBudget({ minPrice: '60', maxPrice: '149.99' })
    expect(screen.getByRole('radio', { name: /Mid-range/ })).toBeChecked()
  })

  it('opens a max price that is not a range as Custom', () => {
    renderBudget({ maxPrice: '80' })

    expect(screen.getByRole('radio', { name: 'Custom' })).toBeChecked()
    expect(screen.getByLabelText('Up to')).toHaveValue(80)
  })

  it('shows only Custom when there are no ranges', () => {
    renderBudget({}, null)

    expect(screen.getAllByRole('radio')).toHaveLength(1)
    expect(screen.getByRole('radio', { name: 'Custom' })).toBeInTheDocument()
  })

  it('clears the budget filter', async () => {
    const user = userEvent.setup()
    const { onSetFilter, onClose } = renderBudget({ minPrice: '60', maxPrice: '150' })

    await user.click(screen.getByRole('button', { name: 'Clear all' }))

    expect(onSetFilter).toHaveBeenCalledWith({ minPrice: '', maxPrice: '' })
    expect(onClose).toHaveBeenCalled()
  })

  it('puts every demo gig in exactly one range', async () => {
    const user = userEvent.setup()
    // The rule of GET /api/gigs/price-ranges, on the real demo prices
    const prices = [...new Set(demoGigs.map((gig) => Math.round(gig.price)))].sort((a, b) => a - b)
    const thirdIdx = Math.floor(prices.length / 3)
    const ranges = { lowMax: prices[thirdIdx], highMin: prices[thirdIdx * 2] }
    const { onSetFilter } = renderBudget({}, ranges)
    const appliedRanges = []
    for (const name of [/Value/, /Mid-range/, /High-end/]) {
      await user.click(screen.getByRole('radio', { name }))
      await user.click(screen.getByRole('button', { name: 'Apply' }))
      appliedRanges.push(onSetFilter.mock.lastCall[0])
    }

    demoGigs.forEach(({ price }) => {
      const matches = appliedRanges.filter(
        ({ minPrice, maxPrice }) =>
          (!minPrice || price >= +minPrice) && (!maxPrice || price <= +maxPrice),
      )
      expect(matches, `$${price}`).toHaveLength(1)
    })
  })
})

describe('gigService.getPriceRanges', () => {
  it('splits the result prices into thirds, ignoring the current price limits', async () => {
    localStorage.clear()
    // The rule, on the real demo prices: the price a third of the way up, and two thirds
    const prices = [...new Set(demoGigs.map((gig) => Math.round(gig.price)))].sort((a, b) => a - b)
    const thirdIdx = Math.floor(prices.length / 3)

    const ranges = await gigService.getPriceRanges({ maxPrice: '30' })

    expect(ranges).toEqual({ lowMax: prices[thirdIdx], highMin: prices[thirdIdx * 2] })
    expect(ranges.lowMax).toBeLessThan(ranges.highMin)
  })

  it('puts every demo gig in exactly one range', async () => {
    const user = userEvent.setup()
    localStorage.clear()
    const ranges = await gigService.getPriceRanges()
    const { onSetFilter } = renderBudget({}, ranges)
    const appliedRanges = []
    for (const name of [/Value/, /Mid-range/, /High-end/]) {
      await user.click(screen.getByRole('radio', { name }))
      await user.click(screen.getByRole('button', { name: 'Apply' }))
      appliedRanges.push(onSetFilter.mock.lastCall[0])
    }

    demoGigs.forEach(({ price }) => {
      const matches = appliedRanges.filter(
        ({ minPrice, maxPrice }) =>
          (!minPrice || price >= +minPrice) && (!maxPrice || price <= +maxPrice),
      )
      expect(matches, `$${price}`).toHaveLength(1)
    })
  })

  it('returns null when there are fewer than 3 different prices', async () => {
    localStorage.clear()
    const ranges = await gigService.getPriceRanges({ txt: 'no gig has this title' })
    expect(ranges).toBeNull()
  })
})
