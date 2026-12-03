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
    expect(screen.getByRole('radio', { name: 'Mid-range $60-$150' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'High-end $150 & Above' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Custom' })).toBeInTheDocument()
  })

  it('applies the Value budget range', async () => {
    const user = userEvent.setup()
    const { onSetFilter, onClose } = renderBudget()

    await user.click(screen.getByRole('radio', { name: /Value/ }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(onSetFilter).toHaveBeenCalledWith({ minPrice: '', maxPrice: '60' })
    expect(onClose).toHaveBeenCalled()
  })

  it('applies the Mid-range and High-end ranges as min and max prices', async () => {
    const user = userEvent.setup()
    const { onSetFilter } = renderBudget()

    await user.click(screen.getByRole('radio', { name: /Mid-range/ }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    expect(onSetFilter).toHaveBeenLastCalledWith({ minPrice: '60', maxPrice: '150' })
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
    renderBudget({ minPrice: '60', maxPrice: '150' })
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
})

describe('gigService.getPriceRanges', () => {
  it('splits the result prices into thirds, ignoring the current price limits', async () => {
    localStorage.clear()
    const ranges = await gigService.getPriceRanges({ maxPrice: '30' })
    expect(ranges).toEqual(PRICE_RANGES)

    const prices = [...new Set(demoGigs.map((gig) => gig.price))]
    expect(prices.length).toBeGreaterThanOrEqual(3)
  })

  it('returns null when there are fewer than 3 different prices', async () => {
    localStorage.clear()
    const ranges = await gigService.getPriceRanges({ txt: 'no gig has this title' })
    expect(ranges).toBeNull()
  })
})
