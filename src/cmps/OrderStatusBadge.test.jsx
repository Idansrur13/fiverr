import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OrderStatusBadge } from './OrderStatusBadge'

describe('OrderStatusBadge', () => {
  it('shows the label of each status', () => {
    const statuses = [
      ['PENDING', 'Pending'],
      ['IN_PROGRESS', 'In progress'],
      ['DELIVERED', 'Delivered'],
      ['COMPLETED', 'Completed'],
      ['CANCELLED', 'Cancelled'],
    ]

    for (const [status, label] of statuses) {
      const { unmount } = render(<OrderStatusBadge status={status} />)
      expect(screen.getByText(label)).toHaveAttribute('data-status', status)
      unmount()
    }
  })

  it('shows Late for an open order after its due date', () => {
    render(
      <OrderStatusBadge
        status="IN_PROGRESS"
        dueAt="2026-12-04T12:00:00.000Z"
        now={new Date('2026-12-05T12:00:00.000Z').getTime()}
      />,
    )

    expect(screen.getByText('Late')).toHaveAttribute('data-status', 'LATE')
  })
})
