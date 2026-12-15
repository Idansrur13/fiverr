import { describe, it, expect } from 'vitest'
import { render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Provider } from 'react-redux'
import { AppHeader } from './AppHeader'
import { store } from '../store/store'
import { LOGOUT, SET_USER } from '../store/user.reducer'

function LocationStub() {
  const { pathname, search } = useLocation()
  return <h1>Page {pathname + search}</h1>
}

function renderHeader() {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/']}>
        <AppHeader />
        <Routes>
          <Route path="*" element={<LocationStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

async function openMenu(user) {
  await user.click(screen.getByRole('button', { name: 'Open menu' }))
  return screen.getByRole('dialog', { name: 'Menu' })
}

describe('MobileMenu', () => {
  it('opens from the hamburger button', async () => {
    const user = userEvent.setup()
    renderHeader()
    const hamburger = screen.getByRole('button', { name: 'Open menu' })

    expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()
    expect(hamburger).toHaveAttribute('aria-expanded', 'false')

    const menu = await openMenu(user)

    expect(hamburger).toHaveAttribute('aria-expanded', 'true')
    expect(menu).toHaveTextContent('Sign in')
    expect(menu).toHaveTextContent('Join makerr')
    expect(menu).toHaveTextContent('Explore')
    expect(menu).toHaveTextContent('Programming & Tech')
    // The page behind the menu doesn't scroll, and scrolls again once it closes
    expect(document.body.style.overflow).toBe('hidden')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()
    expect(document.body.style.overflow).toBe('')
    expect(hamburger).toHaveFocus()
  })

  it('closes when a link is clicked', async () => {
    const user = userEvent.setup()
    renderHeader()
    const menu = await openMenu(user)

    await user.click(within(menu).getByRole('link', { name: 'Music & Audio' }))

    expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Page /categories/music-audio' }),
    ).toBeInTheDocument()
  })

  it('closes on outside click', async () => {
    const user = userEvent.setup()
    renderHeader()
    const menu = await openMenu(user)

    // A click inside the panel keeps it open
    await user.click(screen.getByRole('heading', { name: 'Categories' }))
    expect(menu).toBeInTheDocument()

    await user.click(screen.getByRole('heading', { name: 'Page /' }))
    expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()
  })

  it('hides the orders link when logged out', async () => {
    store.dispatch({ type: LOGOUT })
    const user = userEvent.setup()
    renderHeader()
    const menu = await openMenu(user)

    expect(within(menu).queryByRole('link', { name: 'Orders' })).not.toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: 'Explore' })).toBeInTheDocument()
  })

  it('shows the orders link when logged in', async () => {
    store.dispatch({
      type: SET_USER,
      user: { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' },
    })
    const user = userEvent.setup()
    renderHeader()
    const menu = await openMenu(user)

    expect(within(menu).getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/orders')
    store.dispatch({ type: LOGOUT })
  })

  it('shows Become a Seller or Switch to selling by the user', async () => {
    const maya = { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' }
    store.dispatch({ type: SET_USER, user: { ...maya, isSeller: false } })
    const user = userEvent.setup()
    renderHeader()
    let menu = await openMenu(user)

    expect(within(menu).getByRole('link', { name: 'Become a Seller' })).toHaveAttribute(
      'href',
      '/start_selling',
    )
    expect(within(menu).queryByRole('link', { name: 'Switch to selling' })).not.toBeInTheDocument()

    await user.keyboard('{Escape}')
    act(() => {
      store.dispatch({ type: SET_USER, user: { ...maya, isSeller: true } })
    })
    menu = await openMenu(user)

    expect(within(menu).getByRole('link', { name: 'Switch to selling' })).toHaveAttribute(
      'href',
      '/seller/dashboard',
    )
    expect(within(menu).queryByRole('link', { name: 'Become a Seller' })).not.toBeInTheDocument()
    store.dispatch({ type: LOGOUT })
  })
})
