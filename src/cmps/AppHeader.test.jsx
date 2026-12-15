import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { cleanup, render, screen, act, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import { AppHeader } from './AppHeader'
import { AppLoginModal } from './AppLoginModal'
import { store } from '../store/store'
import userEvent from '@testing-library/user-event'
import { CLOSE_LOGIN_MODAL, LOGOUT, SET_AUTH_ERROR, SET_USER } from '../store/user.reducer'

function renderHeaderAt(path) {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <AppHeader />
        <AppLoginModal />
      </MemoryRouter>
    </Provider>,
  )
}

function scrollWindowTo(y) {
  act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true })
    window.dispatchEvent(new Event('scroll'))
  })
}

describe('AppHeader', () => {
  beforeEach(() => {
    // A checked guest, unless a test logs in
    store.dispatch({ type: LOGOUT })
  })

  afterEach(() => {
    scrollWindowTo(0)
  })

  it('hides only the search at the top of the home page', () => {
    renderHeaderAt('/')
    const header = screen.getByRole('banner')
    expect(header).toHaveClass('home-header')
    expect(header).not.toHaveClass('scrolled')
    expect(screen.queryByRole('search')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'makerr' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Join' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Page sections' })).toBeInTheDocument()
  })

  it('shows the search after scrolling on the home page', () => {
    renderHeaderAt('/')

    scrollWindowTo(200)
    expect(screen.getByRole('banner')).toHaveClass('scrolled')
    expect(screen.getByRole('search')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Page sections' })).toBeInTheDocument()

    scrollWindowTo(0)
    expect(screen.getByRole('banner')).not.toHaveClass('scrolled')
    expect(screen.queryByRole('search')).not.toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Page sections' })).toBeInTheDocument()
  })

  it('always shows the search on other pages', () => {
    renderHeaderAt('/explore')
    const header = screen.getByRole('banner')
    expect(header).not.toHaveClass('home-header')
    expect(header).not.toHaveClass('scrolled')
    expect(screen.getByRole('search')).toBeInTheDocument()
  })

  it('shows the section links only on the home page', () => {
    renderHeaderAt('/')
    const sections = screen.getByRole('navigation', { name: 'Page sections' })
    expect(
      within(sections)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Business essentials', 'All categories', 'Freelancer stories', 'AI experts', 'FAQ'])
    expect(within(sections).getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '#faq')
    expect(screen.queryByRole('navigation', { name: 'Categories' })).not.toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveClass('with-sections')
    cleanup()

    renderHeaderAt('/explore')
    expect(screen.queryByRole('navigation', { name: 'Page sections' })).not.toBeInTheDocument()
    expect(screen.getByRole('banner')).not.toHaveClass('with-sections')
  })

  it('scrolls to the section of a section link', async () => {
    const user = userEvent.setup()
    const section = document.createElement('section')
    section.id = 'all-categories'
    section.scrollIntoView = vi.fn()
    document.body.append(section)
    renderHeaderAt('/')

    await user.click(screen.getByRole('link', { name: 'All categories' }))
    expect(section.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' })

    // A section that isn't on the page yet: nothing happens, and nothing breaks
    await user.click(screen.getByRole('link', { name: 'FAQ' }))
    expect(section.scrollIntoView).toHaveBeenCalledTimes(1)
    section.remove()
  })

  it('shows the categories on the home page of a logged in user, not the section links', () => {
    store.dispatch({ type: SET_USER, user: { id: 'u1', fullname: 'Or Tabibi', imgUrl: '' } })
    renderHeaderAt('/')
    expect(screen.getByRole('navigation', { name: 'Categories' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Page sections' })).not.toBeInTheDocument()
  })

  it('shows the category row only on the home and explore pages', () => {
    renderHeaderAt('/explore')
    expect(screen.getByRole('navigation', { name: 'Categories' })).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveClass('with-categories')
  })

  it.each(['/gig/g101', '/orders', '/user/u101', '/seller/dashboard'])(
    'hides the category row on %s',
    (path) => {
      renderHeaderAt(path)
      expect(screen.queryByRole('navigation', { name: 'Categories' })).not.toBeInTheDocument()
      expect(screen.getByRole('banner')).not.toHaveClass('with-categories')
    },
  )

  it('hides the search bar on the home page', () => {
    renderHeaderAt('/')
    expect(screen.queryByRole('search')).not.toBeInTheDocument()
  })

  it('shows the search bar on /explore', () => {
    renderHeaderAt('/explore')
    expect(screen.getByRole('search')).toBeInTheDocument()
  })

  it('shows the full search placeholder on large screens', () => {
    renderHeaderAt('/explore')
    expect(screen.getByRole('combobox', { name: 'Search services' })).toHaveAttribute(
      'placeholder',
      'What service are you looking for today?',
    )
  })

  it('shows the short search placeholder below 900px', () => {
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query === '(max-width: 899px)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    renderHeaderAt('/explore')
    expect(screen.getByRole('combobox', { name: 'Search services' })).toHaveAttribute(
      'placeholder',
      'Find services',
    )
    vi.unstubAllGlobals()
  })

  it('shows the orders button when logged in', () => {
    store.dispatch({
      type: SET_USER,
      user: { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' },
    })
    renderHeaderAt('/')
    expect(screen.getByRole('button', { name: 'Orders' })).toHaveAttribute('aria-expanded', 'false')
    store.dispatch({ type: LOGOUT })
  })

  it('hides the orders button when logged out', () => {
    store.dispatch({ type: LOGOUT })
    renderHeaderAt('/')
    expect(screen.queryByRole('button', { name: 'Orders' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Join' })).toBeInTheDocument()
  })

  it('renders Freelance on makerr in the nav', () => {
    renderHeaderAt('/')
    const nav = screen.getByRole('banner').querySelector('.main-nav')
    expect(within(nav).getByRole('link', { name: 'Freelance on makerr' })).toHaveAttribute(
      'href',
      '/seller/dashboard',
    )
  })

  it('does not render Connect to your AI', () => {
    renderHeaderAt('/')
    expect(screen.queryByText('Connect to your AI')).not.toBeInTheDocument()
  })

  it('links the logo to the home page', () => {
    renderHeaderAt('/explore')
    const logo = screen.getByRole('link', { name: 'makerr' })
    expect(logo).toHaveAttribute('href', '/')
    expect(within(logo).getByRole('img', { name: 'makerr' })).toBeInTheDocument()
  })
})

describe('AppHeader login', () => {
  beforeEach(() => {
    store.dispatch({ type: CLOSE_LOGIN_MODAL })
  })

  it('opens the login modal in join mode from Join', async () => {
    store.dispatch({ type: LOGOUT })
    const user = userEvent.setup()
    renderHeaderAt('/explore')

    await user.click(screen.getByRole('button', { name: 'Join' }))

    expect(store.getState().userModule.loginModalMode).toBe('join')
    expect(screen.getByRole('dialog', { name: 'Create a new account' })).toBeInTheDocument()
  })

  it('opens the login modal from Sign in and from Join', async () => {
    store.dispatch({ type: LOGOUT })
    const user = userEvent.setup()
    renderHeaderAt('/explore')

    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByRole('dialog', { name: 'Sign in to your account' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Join' }))
    expect(screen.getByRole('dialog', { name: 'Create a new account' })).toBeInTheDocument()
  })

  it('opens the sign in modal with the error from the Google redirect, and clears it on close', async () => {
    store.dispatch({ type: SET_AUTH_ERROR, authErrorMsg: 'User denied access' })
    const user = userEvent.setup()
    renderHeaderAt('/explore')

    expect(screen.getByRole('dialog', { name: 'Sign in to your account' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('User denied access')

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(store.getState().userModule.authErrorMsg).toBe('')
  })

  it('opens the login modal from the mobile menu', async () => {
    store.dispatch({ type: LOGOUT })
    const user = userEvent.setup()
    renderHeaderAt('/')

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    await user.click(screen.getByRole('button', { name: 'Join makerr' }))

    expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Create a new account' })).toBeInTheDocument()
  })

  it('shows the account menu instead of Sign in and Join when logged in', async () => {
    store.dispatch({
      type: SET_USER,
      user: { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' },
    })
    const user = userEvent.setup()
    renderHeaderAt('/explore')

    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    expect(screen.queryByRole('button', { name: 'Join makerr' })).not.toBeInTheDocument()

    store.dispatch({ type: LOGOUT })
  })

  it('shows the icons row only when logged in', () => {
    store.dispatch({ type: LOGOUT })
    const { unmount } = render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/explore']}>
          <AppHeader />
        </MemoryRouter>
      </Provider>,
    )
    expect(screen.queryByRole('button', { name: 'Notifications' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Messages' })).not.toBeInTheDocument()
    unmount()

    act(() => {
      store.dispatch({
        type: SET_USER,
        user: { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' },
      })
    })
    renderHeaderAt('/explore')

    // Like fiverr.com: the bell, the messages, the lists, then Orders and the avatar
    const nav = screen.getByRole('banner').querySelector('.main-nav')
    const names = [...nav.querySelectorAll('.header-icon-btn, .orders-dropdown-btn')].map(
      (el) => el.getAttribute('aria-label') ?? el.textContent.trim(),
    )
    expect(names).toEqual(['Notifications', 'Messages', 'Lists', 'Orders'])
    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()

    act(() => {
      store.dispatch({ type: LOGOUT })
    })
  })

  it('links messages to the inbox and the heart to the wishlist', () => {
    act(() => {
      store.dispatch({
        type: SET_USER,
        user: { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' },
      })
    })
    renderHeaderAt('/explore')

    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute('href', '/inbox')
    expect(screen.getByRole('link', { name: 'Lists' })).toHaveAttribute('href', '/wishlist')

    act(() => {
      store.dispatch({ type: LOGOUT })
    })
  })
})
