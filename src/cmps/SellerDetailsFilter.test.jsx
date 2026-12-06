import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SellerDetailsFilter } from './SellerDetailsFilter'
import { gigService } from '../services/gig.service'

// What GET /api/gigs/filter-options answers (most common first)
const FILTER_OPTIONS = {
  languages: [
    { value: 'English', count: 40 },
    { value: 'Hebrew', count: 12 },
    { value: 'Spanish', count: 8 },
    { value: 'Arabic', count: 6 },
    { value: 'German', count: 3 },
    { value: 'Japanese', count: 3 },
    { value: 'Hindi', count: 2 },
  ],
  countries: [
    { value: 'Israel', count: 12 },
    { value: 'Spain', count: 8 },
  ],
}

function renderFilter(filterChanges = {}) {
  const onSetFilter = vi.fn()
  const onClose = vi.fn()
  render(
    <SellerDetailsFilter
      filterBy={{ ...gigService.getDefaultFilter(), ...filterChanges }}
      filterOptions={FILTER_OPTIONS}
      onSetFilter={onSetFilter}
      onClose={onClose}
    />,
  )
  return { onSetFilter, onClose }
}

describe('SellerDetailsFilter', () => {
  it('applies the selected seller levels', async () => {
    const user = userEvent.setup()
    const { onSetFilter, onClose } = renderFilter()

    await user.click(screen.getByRole('checkbox', { name: 'Top Rated Seller' }))
    await user.click(screen.getByRole('checkbox', { name: 'Level 2' }))
    await user.click(screen.getByRole('checkbox', { name: 'Hebrew (12)' }))
    await user.click(screen.getByRole('checkbox', { name: 'Israel (12)' }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(onSetFilter).toHaveBeenCalledWith({
      level: 'TOP_RATED,LEVEL_2',
      language: 'Hebrew',
      country: 'Israel',
    })
    expect(onClose).toHaveBeenCalled()
  })

  it('shows more languages on + more', async () => {
    const user = userEvent.setup()
    renderFilter()

    // The first 5 only
    expect(screen.getByRole('checkbox', { name: 'German (3)' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Japanese (3)' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ 2 more' }))

    expect(screen.getByRole('checkbox', { name: 'Japanese (3)' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Hindi (2)' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /more$/ })).not.toBeInTheDocument()
  })

  it('opens with the choices from the URL, a hidden one included', () => {
    renderFilter({ level: 'NEW', language: 'Hindi' })

    expect(screen.getByRole('checkbox', { name: 'New Seller' })).toBeChecked()
    // Hindi is past the first 5, but it's chosen, so it shows
    expect(screen.getByRole('checkbox', { name: 'Hindi (2)' })).toBeChecked()
  })

  it('clears all the seller details', async () => {
    const user = userEvent.setup()
    const { onSetFilter, onClose } = renderFilter({ level: 'TOP_RATED', country: 'Spain' })

    await user.click(screen.getByRole('button', { name: 'Clear all' }))

    expect(onSetFilter).toHaveBeenCalledWith({ level: '', language: '', country: '' })
    expect(onClose).toHaveBeenCalled()
  })
})
