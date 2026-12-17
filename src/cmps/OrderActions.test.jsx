import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OrderActions } from './OrderActions'

const pendingOrder = { id: 'order-1', status: 'PENDING', gig: { title: 'Logo design' } }

describe('OrderActions', () => {
  it('shows approve and reject for a pending order', () => {
    render(<OrderActions order={pendingOrder} onUpdateStatus={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Approve' })).toHaveClass('is-primary')
    expect(screen.getByRole('button', { name: 'Reject' })).toHaveClass('is-secondary')
  })

  it('asks for confirmation before rejecting', async () => {
    const user = userEvent.setup()
    const onUpdateStatus = vi.fn().mockResolvedValue({})
    render(<OrderActions order={pendingOrder} onUpdateStatus={onUpdateStatus} />)

    await user.click(screen.getByRole('button', { name: 'Reject' }))

    expect(onUpdateStatus).not.toHaveBeenCalled()
    expect(screen.getByText('Reject this order?')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Keep order' }))
    expect(onUpdateStatus).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reject' }))
    await user.click(screen.getByRole('button', { name: 'Yes, reject' }))
    expect(onUpdateStatus).toHaveBeenCalledWith('order-1', 'CANCELLED')
  })

  it('approves without asking', async () => {
    const user = userEvent.setup()
    const onUpdateStatus = vi.fn().mockResolvedValue({})
    render(<OrderActions order={pendingOrder} onUpdateStatus={onUpdateStatus} />)

    await user.click(screen.getByRole('button', { name: 'Approve' }))

    expect(onUpdateStatus).toHaveBeenCalledWith('order-1', 'IN_PROGRESS')
  })

  it('locks both buttons of the order while it updates', async () => {
    const user = userEvent.setup()
    render(<OrderActions order={pendingOrder} onUpdateStatus={() => new Promise(() => {})} />)

    await user.click(screen.getByRole('button', { name: 'Approve' }))

    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled()
  })

  it('shows the error next to the buttons and unlocks them', async () => {
    const user = userEvent.setup()
    const onUpdateStatus = vi.fn().mockRejectedValue(new Error('Network error'))
    render(<OrderActions order={pendingOrder} onUpdateStatus={onUpdateStatus} />)

    await user.click(screen.getByRole('button', { name: 'Approve' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not update the order')
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
  })

  it('shows nothing for an order without a next step', () => {
    const { container } = render(
      <OrderActions order={{ ...pendingOrder, status: 'COMPLETED' }} onUpdateStatus={vi.fn()} />,
    )

    expect(container).toBeEmptyDOMElement()
  })
})
