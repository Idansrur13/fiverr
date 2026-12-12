import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Provider } from 'react-redux'
import { combineReducers, legacy_createStore as createStore } from 'redux'
import { ProtectedRoute } from './ProtectedRoute'
import { AppLoginModal } from './AppLoginModal'
import { store } from '../store/store'
import { httpService } from '../services/http.service'
import { CLOSE_LOGIN_MODAL, LOGOUT, SET_USER, userReducer } from '../store/user.reducer'

const { auth } = vi.hoisted(() => ({
  auth: {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
  },
}))

vi.mock('../services/supabase.service', () => ({
  getSupabase: async () => ({ auth }),
  isSupabaseConfigured: () => true,
}))

const loggedinUser = { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' }

function LocationStub() {
  return <p>Page {useLocation().pathname}</p>
}

function renderSellerPage() {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/seller/dashboard']}>
        <Routes>
          <Route
            path="/seller/dashboard"
            element={
              <ProtectedRoute isSellerOnly>
                <h1>Dashboard</h1>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<LocationStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

function renderProtectedPage() {
  const user = userEvent.setup()
  render(
    <Provider store={store}>
      <MemoryRouter>
        <ProtectedRoute>
          <h1>My Orders</h1>
        </ProtectedRoute>
        <AppLoginModal />
      </MemoryRouter>
    </Provider>,
  )
  return user
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.restoreAllMocks()
    store.dispatch({ type: LOGOUT })
    store.dispatch({ type: CLOSE_LOGIN_MODAL })
  })

  it('renders the page for a logged in user', () => {
    store.dispatch({ type: SET_USER, user: loggedinUser })
    renderProtectedPage()

    expect(screen.getByRole('heading', { name: 'My Orders' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens the login modal for a logged out user', () => {
    renderProtectedPage()

    expect(screen.getByRole('dialog', { name: 'Sign in to your account' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'My Orders' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to continue' })).toHaveClass(
      'page-title',
    )
  })

  it('shows the page after signing in from the modal', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: {
        user: { id: 'auth-1', email: 'maya@test.com', user_metadata: { fullname: 'Maya Cohen' } },
      },
      error: null,
    })
    const user = renderProtectedPage()

    await user.click(screen.getByRole('button', { name: 'Continue with email/username' }))
    const loginDialog = screen.getByRole('dialog', { name: 'Continue with your email or username' })
    await user.type(within(loginDialog).getByLabelText('Email'), 'maya@test.com')
    await user.type(within(loginDialog).getByLabelText('Password'), 'secret123')
    await user.click(within(loginDialog).getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: 'My Orders' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('lets the user open the modal again after closing it', async () => {
    const user = renderProtectedPage()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sign in to continue' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')

    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByRole('dialog', { name: 'Sign in to your account' })).toBeInTheDocument()
  })

  it('closes the login modal when leaving the page', () => {
    const { unmount } = render(
      <Provider store={store}>
        <MemoryRouter>
          <ProtectedRoute>
            <h1>My Orders</h1>
          </ProtectedRoute>
        </MemoryRouter>
      </Provider>,
    )
    expect(store.getState().userModule.loginModalMode).toBe('login')

    unmount()

    expect(store.getState().userModule.loginModalMode).toBeNull()
  })

  it('waits for the saved session before deciding', () => {
    const appStartStore = createStore(combineReducers({ userModule: userReducer }))
    render(
      <Provider store={appStartStore}>
        <MemoryRouter>
          <ProtectedRoute>
            <h1>My Orders</h1>
          </ProtectedRoute>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByText('Loading...')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'My Orders' })).not.toBeInTheDocument()

    act(() => {
      appStartStore.dispatch({ type: SET_USER, user: loggedinUser })
    })
    expect(screen.getByRole('heading', { name: 'My Orders' })).toBeInTheDocument()
  })

  it('sends a user who is not a seller to /start_selling', () => {
    store.dispatch({ type: SET_USER, user: { ...loggedinUser, isSeller: false } })
    renderSellerPage()

    expect(screen.getByText('Page /start_selling')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument()
  })

  it('shows a seller page to a seller', () => {
    store.dispatch({ type: SET_USER, user: { ...loggedinUser, isSeller: true } })
    renderSellerPage()

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('loads the app user before deciding on a seller page', async () => {
    vi.spyOn(httpService, 'get').mockResolvedValue({ ...loggedinUser, isSeller: true })
    store.dispatch({ type: SET_USER, user: loggedinUser })
    renderSellerPage()

    expect(screen.getByText('Loading...')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(httpService.get).toHaveBeenCalledWith('users/me')
  })

  it('shows an error with a retry when the app user cannot be loaded', async () => {
    const getSpy = vi.spyOn(httpService, 'get').mockRejectedValue(new Error('Network Error'))
    store.dispatch({ type: SET_USER, user: loggedinUser })
    const user = userEvent.setup()
    renderSellerPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your account. Please try again.',
    )

    getSpy.mockResolvedValue({ ...loggedinUser, isSeller: false })
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Page /start_selling')).toBeInTheDocument()
  })
})
