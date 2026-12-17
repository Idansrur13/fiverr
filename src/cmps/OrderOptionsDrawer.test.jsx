import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { OrderCard } from './OrderCard'

const gig = {
  id: 'gig-1',
  title: 'Logo design',
  price: 40,
  daysToMake: 2,
  images: ['logo.jpg'],
  owner: { id: 'seller-1', fullname: 'Seller' },
  packages: [
    { id: 'basic', tier: 'BASIC', title: 'Basic', price: 40, daysToMake: 2, features: ['Logo'] },
    {
      id: 'standard',
      tier: 'STANDARD',
      title: 'Standard',
      price: 80,
      daysToMake: 3,
      features: ['Logo', 'Source file'],
    },
  ],
  extras: [
    {
      id: 'source-extra',
      title: 'Editable file',
      description: 'Get an editable project file.',
      price: 15,
      extraDays: 2,
    },
  ],
}

function CheckoutStub() {
  const { search } = useLocation()
  return <p>{search}</p>
}

function renderOrderCard(path = `/gig/${gig.id}`) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/gig/:gigId" element={<OrderCard gig={gig} />} />
        <Route path="/checkout/:gigId" element={<CheckoutStub />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('OrderOptionsDrawer', () => {
  it('opens from Continue with the selected package', () => {
    renderOrderCard(`/gig/${gig.id}?package=STANDARD`)

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    const drawer = screen.getByRole('dialog', { name: 'Order options' })
    expect(within(drawer).getByRole('heading', { name: 'Standard' })).toBeInTheDocument()
    expect(within(drawer).getByText('$80.00')).toBeInTheDocument()
  })

  it('updates the total when the quantity changes', () => {
    renderOrderCard()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    const drawer = screen.getByRole('dialog')
    fireEvent.click(within(drawer).getByRole('button', { name: 'Increase quantity' }))
    fireEvent.click(within(drawer).getByRole('button', { name: 'Increase quantity' }))

    expect(within(drawer).getByRole('button', { name: 'Continue ($120.00)' })).toBeInTheDocument()
    expect(within(drawer).getByLabelText('Gig quantity')).toHaveTextContent('3')
  })

  it('adds the price and days of a selected extra', () => {
    renderOrderCard()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    const drawer = screen.getByRole('dialog')
    fireEvent.click(within(drawer).getByLabelText(/Editable file/))

    expect(within(drawer).getByRole('button', { name: 'Continue ($55.00)' })).toBeInTheDocument()
    expect(within(drawer).getByText('(+2 days)')).toBeInTheDocument()
  })

  it('closes on Escape and returns the focus to Continue', async () => {
    const user = userEvent.setup()
    renderOrderCard()
    const opener = screen.getByRole('button', { name: 'Continue' })
    await user.click(opener)

    expect(screen.getByRole('button', { name: 'Close order options' })).toHaveFocus()
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('locks the page scroll only while it is open', () => {
    renderOrderCard()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.click(screen.getByRole('button', { name: 'Close order options' }))

    expect(document.body.style.overflow).toBe('')
  })

  it('goes to checkout with the package, quantity and extras', () => {
    renderOrderCard()
    fireEvent.click(screen.getByRole('tab', { name: 'Standard' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    const drawer = screen.getByRole('dialog')
    fireEvent.click(within(drawer).getByRole('button', { name: 'Increase quantity' }))
    fireEvent.click(within(drawer).getByLabelText(/Editable file/))
    fireEvent.click(within(drawer).getByRole('button', { name: 'Continue ($175.00)' }))

    expect(screen.getByText('?package=STANDARD&quantity=2&extras=source-extra')).toBeInTheDocument()
  })
})
