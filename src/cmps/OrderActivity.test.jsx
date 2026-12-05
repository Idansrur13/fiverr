import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { OrderActivity } from './OrderActivity'

describe('OrderActivity', () => {
  it('lists the order events newest first', () => {
    render(
      <OrderActivity
        order={{
          status: 'DELIVERED',
          createdAt: '2026-12-01T10:00:00.000Z',
          startedAt: '2026-12-02T10:00:00.000Z',
          deliveredAt: '2026-12-03T10:00:00.000Z',
          statusHistory: [{ status: 'DELIVERED', createdAt: '2026-12-03T10:00:00.000Z' }],
        }}
      />,
    )

    const events = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(events.map((event) => within(event).getByRole('heading').textContent)).toEqual([
      'Delivery submitted',
      'Order started',
      'Order placed',
    ])
  })

  it('shows a cancelled order event', () => {
    render(
      <OrderActivity
        order={{
          status: 'CANCELLED',
          createdAt: '2026-12-01T10:00:00.000Z',
          cancelledAt: '2026-12-02T10:00:00.000Z',
        }}
      />,
    )

    expect(screen.getByText('Order cancelled')).toBeInTheDocument()
  })

  it('shows delivery details and submitted requirements', () => {
    render(
      <OrderActivity
        order={{
          createdAt: '2026-12-01T10:00:00.000Z',
          requirements: {
            submittedAt: '2026-12-02T10:00:00.000Z',
            answers: [{ question: 'Color palette', answer: 'Use blue colors' }],
          },
          deliveries: [
            {
              submittedAt: '2026-12-03T10:00:00.000Z',
              message: 'First draft',
              files: [{ name: 'draft.png' }],
            },
          ],
        }}
      />,
    )

    expect(screen.getByText('Requirements submitted')).toBeInTheDocument()
    expect(screen.getByText('Color palette: Use blue colors')).toBeInTheDocument()
    expect(screen.getByText('First draft · Files: draft.png')).toBeInTheDocument()
  })
})
