import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { Bell, Mail } from 'lucide-react'
import { HeaderIconButton } from './HeaderIconButton'

function renderIcon(props) {
  return render(
    <MemoryRouter>
      <p>Outside the panel</p>
      <HeaderIconButton icon={Bell} label="Notifications" {...props}>
        <p>No notifications yet</p>
      </HeaderIconButton>
    </MemoryRouter>,
  )
}

describe('HeaderIconButton', () => {
  it('shows the badge only above zero', () => {
    const { container, unmount } = renderIcon({ badge: 0 })
    expect(container.querySelector('.header-icon-badge')).toBeNull()
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument()
    unmount()

    renderIcon({ badge: 3 })
    expect(document.querySelector('.header-icon-badge')).toHaveTextContent(/^3$/)
    // The count is part of the accessible name
    expect(screen.getByRole('button', { name: 'Notifications, 3 new' })).toBeInTheDocument()
  })

  it('shows 9+ above nine', () => {
    renderIcon({ badge: 12 })
    expect(document.querySelector('.header-icon-badge')).toHaveTextContent(/^9\+$/)
  })

  it('opens and closes its panel', async () => {
    const user = userEvent.setup()
    renderIcon()
    const button = screen.getByRole('button', { name: 'Notifications' })

    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toHaveTextContent(
      'No notifications yet',
    )

    // Escape closes it and the focus goes back to the button
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button).toHaveFocus()

    // An outside click closes it too
    await user.click(button)
    await user.click(screen.getByText('Outside the panel'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders a link when it has a destination', () => {
    render(
      <MemoryRouter>
        <HeaderIconButton icon={Mail} label="Messages" to="/inbox" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute('href', '/inbox')
    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute(
      'data-tooltip',
      'Messages',
    )
  })
})
