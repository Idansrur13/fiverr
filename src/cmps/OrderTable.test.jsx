import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { OrderTable } from './OrderTable'

const orders = [
  { id: 'pending', status: 'PENDING', gig: { title: 'Pending gig' } },
  { id: 'in-progress', status: 'IN_PROGRESS', gig: { title: 'Active gig' } },
  { id: 'delivered', status: 'DELIVERED', gig: { title: 'Delivered gig' } },
  { id: 'completed', status: 'COMPLETED', gig: { title: 'Completed gig' } },
  { id: 'cancelled', status: 'CANCELLED', gig: { title: 'Cancelled gig' } },
]

function renderOrderTable(element) {
  return render(<MemoryRouter>{element}</MemoryRouter>)
}

describe('OrderTable', () => {
  it('shows only the actions allowed for the order status', () => {
    renderOrderTable(<OrderTable orders={orders} onUpdateStatus={() => {}} />)

    const pendingRow = screen.getByRole('row', { name: /Pending gig/ })
    expect(within(pendingRow).getByRole('button', { name: 'Approve' })).toBeInTheDocument()
    expect(within(pendingRow).getByRole('button', { name: 'Reject' })).toBeInTheDocument()
    expect(within(pendingRow).queryByRole('button', { name: 'Deliver' })).not.toBeInTheDocument()

    const inProgressRow = screen.getByRole('row', { name: /Active gig/ })
    expect(within(inProgressRow).getByRole('button', { name: 'Deliver' })).toBeInTheDocument()
    expect(within(inProgressRow).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()

    const deliveredRow = screen.getByRole('row', { name: /Delivered gig/ })
    expect(within(deliveredRow).getByRole('button', { name: 'Complete' })).toBeInTheDocument()

    for (const title of ['Completed gig', 'Cancelled gig']) {
      const row = screen.getByRole('row', { name: new RegExp(title) })
      expect(within(row).queryByRole('button')).not.toBeInTheDocument()
    }
  })

  it('updates the order status when an action is clicked', async () => {
    const user = userEvent.setup()

    function StatefulOrderTable() {
      const [currentOrders, setCurrentOrders] = useState([orders[0]])

      async function handleUpdate(orderId, status) {
        setCurrentOrders((current) =>
          current.map((order) => (order.id === orderId ? { ...order, status } : order)),
        )
      }

      return <OrderTable orders={currentOrders} onUpdateStatus={handleUpdate} />
    }

    renderOrderTable(<StatefulOrderTable />)
    const pendingRow = screen.getByRole('row', { name: /Pending gig/ })
    await user.click(within(pendingRow).getByRole('button', { name: 'Approve' }))

    expect(await screen.findByText('In progress')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Pending gig/ })).toHaveTextContent('In progress')
    expect(screen.getByRole('button', { name: 'Deliver' })).toBeInTheDocument()
  })

  it('shows the seller the order price and the buyer the total with the service fee', () => {
    const paidOrder = {
      id: 'paid',
      status: 'IN_PROGRESS',
      gig: { title: 'Paid gig' },
      price: 100,
      serviceFee: 5.5,
      total: 105.5,
    }

    const { unmount } = renderOrderTable(
      <OrderTable orders={[paidOrder]} onUpdateStatus={() => {}} />,
    )
    expect(screen.getByRole('row', { name: /Paid gig/ })).toHaveTextContent('$100.00')
    expect(screen.getByRole('row', { name: /Paid gig/ })).not.toHaveTextContent('$105.50')
    unmount()

    renderOrderTable(<OrderTable orders={[paidOrder]} viewer="buyer" />)
    expect(screen.getByRole('row', { name: /Paid gig/ })).toHaveTextContent('$105.50')
  })

  it('shows the seller price with a thousands separator', () => {
    const paidOrder = {
      id: 'large-total',
      status: 'IN_PROGRESS',
      gig: { title: 'Large total gig' },
      price: 2000,
      serviceFee: 57.25,
      total: 2057.25,
    }

    renderOrderTable(<OrderTable orders={[paidOrder]} onUpdateStatus={() => {}} />)

    expect(screen.getByRole('row', { name: /Large total gig/ })).toHaveTextContent('$2,000.00')
  })

  it('shows totals with a thousands separator and two decimals', () => {
    const bigOrder = {
      id: 'big',
      status: 'IN_PROGRESS',
      gig: { title: 'Big gig' },
      price: 1950,
      serviceFee: 107.25,
      total: 2057.25,
    }

    renderOrderTable(<OrderTable orders={[bigOrder]} viewer="buyer" />)
    expect(screen.getByRole('row', { name: /Big gig/ })).toHaveTextContent('$2,057.25')
  })

  it('puts the due date, total, status and actions on the right, under their headers', () => {
    renderOrderTable(<OrderTable orders={[orders[0]]} onUpdateStatus={() => {}} />)

    for (const [name, className] of [
      ['Due on', 'order-table-due'],
      ['Total', 'order-table-total'],
      ['Status', 'order-table-status'],
      ['Actions', 'order-table-actions-cell'],
    ]) {
      expect(screen.getByRole('columnheader', { name })).toHaveClass(className)
    }

    const row = screen.getByRole('row', { name: /Pending gig/ })
    const cells = within(row).getAllByRole('cell')
    expect(cells.at(-4)).toHaveClass('order-table-due')
    expect(cells.at(-3)).toHaveClass('order-table-total')
    expect(cells.at(-2)).toHaveClass('order-table-status')
    expect(cells.at(-1)).toHaveClass('order-table-actions-cell')
    expect(screen.getByRole('columnheader', { name: 'Gig' })).not.toHaveClass('order-table-due')
  })

  it('marks an overdue date without making it bold red', () => {
    const lateOrder = { ...orders[1], dueAt: '2020-01-01T00:00:00.000Z' }
    renderOrderTable(<OrderTable orders={[lateOrder]} onUpdateStatus={() => {}} />)

    const row = screen.getByRole('row', { name: /Active gig/ })
    expect(within(row).getAllByRole('cell').at(-4)).toHaveClass(
      'order-table-due',
      'order-due-date',
      'is-overdue',
    )
    expect(within(row).getByText('Late')).toHaveAttribute('data-status', 'LATE')
  })
})
