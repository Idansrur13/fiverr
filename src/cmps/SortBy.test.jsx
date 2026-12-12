import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SortBy } from './SortBy'
import { gigService } from '../services/gig.service'

function renderSortBy(filterChanges = {}) {
  const onSetFilter = vi.fn()
  render(
    <>
      <p>Outside the sort</p>
      <SortBy
        filterBy={{ ...gigService.getDefaultFilter(), ...filterChanges }}
        onSetFilter={onSetFilter}
      />
    </>,
  )
  return onSetFilter
}

describe('SortBy', () => {
  it('opens the sort options from the Relevance button', async () => {
    const user = userEvent.setup()
    renderSortBy()
    const button = screen.getByRole('button', { name: 'Relevance' })

    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    await user.click(button)

    expect(button).toHaveAttribute('aria-expanded', 'true')
    const options = screen.getAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'Relevance',
      'Best selling',
      'Newest arrivals',
    ])
    expect(screen.getByRole('option', { name: 'Relevance' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    // The focus moves to the chosen option
    expect(screen.getByRole('option', { name: 'Relevance' })).toHaveFocus()
  })

  it('changes the sort on option click', async () => {
    const user = userEvent.setup()
    const onSetFilter = renderSortBy()

    await user.click(screen.getByRole('button', { name: 'Relevance' }))
    await user.click(screen.getByRole('option', { name: 'Newest arrivals' }))

    expect(onSetFilter).toHaveBeenLastCalledWith({ sortBy: 'newest' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Relevance' })).toHaveFocus()
  })

  it('shows the current sort and sends Relevance as an empty value', async () => {
    const user = userEvent.setup()
    const onSetFilter = renderSortBy({ sortBy: 'best-selling' })

    await user.click(screen.getByRole('button', { name: 'Best selling' }))
    await user.click(screen.getByRole('option', { name: 'Relevance' }))

    // '' keeps the default out of the URL
    expect(onSetFilter).toHaveBeenLastCalledWith({ sortBy: '' })
  })

  it('chooses with the keyboard and closes on Escape', async () => {
    const user = userEvent.setup()
    const onSetFilter = renderSortBy()

    await user.click(screen.getByRole('button', { name: 'Relevance' }))
    await user.keyboard('{ArrowDown}{Enter}')
    expect(onSetFilter).toHaveBeenLastCalledWith({ sortBy: 'best-selling' })

    await user.click(screen.getByRole('button', { name: 'Relevance' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Relevance' })).toHaveFocus()
  })

  it('closes on an outside click without changing the sort', async () => {
    const user = userEvent.setup()
    const onSetFilter = renderSortBy()

    await user.click(screen.getByRole('button', { name: 'Relevance' }))
    await user.click(screen.getByText('Outside the sort'))

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onSetFilter).not.toHaveBeenCalled()
  })
})
