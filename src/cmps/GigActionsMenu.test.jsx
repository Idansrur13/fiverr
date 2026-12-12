import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { GigActionsMenu } from './GigActionsMenu'

function makeGig(status) {
  return { id: 'g1', title: 'I will design your logo', status }
}

function renderMenu(gig) {
  const onSetStatus = vi.fn()
  const onRemove = vi.fn()
  render(
    <MemoryRouter>
      <p>Outside</p>
      <GigActionsMenu gig={gig} onSetStatus={onSetStatus} onRemove={onRemove} />
    </MemoryRouter>,
  )
  return { onSetStatus, onRemove, user: userEvent.setup() }
}

function openMenu(user) {
  return user.click(screen.getByRole('button', { name: 'Actions for I will design your logo' }))
}

describe('GigActionsMenu', () => {
  it('shows Pause for an active gig and Activate for a paused gig', async () => {
    const active = renderMenu(makeGig('ACTIVE'))
    await openMenu(active.user)

    expect(screen.getByRole('menuitem', { name: 'Preview' })).toHaveAttribute('href', '/gig/g1')
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/seller/gigs/g1/edit',
    )
    expect(screen.queryByRole('menuitem', { name: 'Activate' })).not.toBeInTheDocument()
    await active.user.click(screen.getByRole('menuitem', { name: 'Pause' }))
    expect(active.onSetStatus).toHaveBeenCalledWith(makeGig('ACTIVE'), 'PAUSED')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    document.body.innerHTML = ''
    const paused = renderMenu(makeGig('PAUSED'))
    await openMenu(paused.user)

    expect(screen.queryByRole('menuitem', { name: 'Pause' })).not.toBeInTheDocument()
    await paused.user.click(screen.getByRole('menuitem', { name: 'Activate' }))
    expect(paused.onSetStatus).toHaveBeenCalledWith(makeGig('PAUSED'), 'ACTIVE')
  })

  it('closes on Escape', async () => {
    const { user } = renderMenu(makeGig('ACTIVE'))
    await openMenu(user)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Preview' })).toHaveFocus()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Actions for I will design your logo' }),
    ).toHaveFocus()
  })

  it('closes on a click outside', async () => {
    const { user } = renderMenu(makeGig('ACTIVE'))
    await openMenu(user)

    await user.click(screen.getByText('Outside'))

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('moves between the items with the arrow keys and deletes', async () => {
    const { user, onRemove } = renderMenu(makeGig('ACTIVE'))
    await openMenu(user)

    await user.keyboard('{ArrowUp}')
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Preview' })).toHaveFocus()

    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    expect(onRemove).toHaveBeenCalledWith(makeGig('ACTIVE'))
  })
})
