import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LoginModal } from './LoginModal'
import { store } from '../store/store'
import { LOGOUT } from '../store/user.reducer'

const { auth } = vi.hoisted(() => ({
  auth: {
    signInWithPassword: vi.fn(),
    signInWithOAuth: vi.fn(),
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

const authUser = {
  id: 'auth-1',
  email: 'maya@test.com',
  user_metadata: { fullname: 'Maya Cohen' },
}

function renderModal(mode = 'login', props = {}) {
  const onClose = vi.fn()
  const user = userEvent.setup()
  render(<LoginModal mode={mode} onClose={onClose} {...props} />)
  return { onClose, user }
}

async function openEmailStep(user, optionName = 'Continue with email/username') {
  await user.click(screen.getByRole('button', { name: optionName }))
}

async function fillLogin(user, { email = 'maya@test.com', password = 'secret123' } = {}) {
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
}

describe('LoginModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    store.dispatch({ type: LOGOUT })
  })

  it('renders the first sign in step with the banner and the email option', () => {
    renderModal()

    expect(screen.getByRole('dialog', { name: 'Sign in to your account' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Success starts here' })).toBeInTheDocument()
    expect(screen.getByText('Over 700 categories')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Join here' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Continue with email/username' })).toBeInTheDocument()
    expect(screen.getByText(/By joining, you agree to our/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
  })

  it('shows Continue with Google on sign in and on join', async () => {
    const { user } = renderModal()
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Join here' }))

    expect(screen.getByRole('dialog', { name: 'Create a new account' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
  })

  it('starts the Google login on click', async () => {
    auth.signInWithOAuth.mockResolvedValue({ data: {}, error: null })
    const { onClose, user } = renderModal()

    await user.click(screen.getByRole('button', { name: 'Continue with Google' }))

    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: expect.stringContaining(window.location.origin) },
    })
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Continue with email/username' })).toBeDisabled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows the error when the Google login fails', async () => {
    auth.signInWithOAuth.mockResolvedValue({
      data: {},
      error: new Error('Unsupported provider: provider is not enabled'),
    })
    const { user } = renderModal()

    await user.click(screen.getByRole('button', { name: 'Continue with Google' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unsupported provider: provider is not enabled',
    )
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeEnabled()
  })

  it('shows Continue with Facebook on sign in and on join', async () => {
    const { user } = renderModal()
    expect(screen.getByRole('button', { name: 'Continue with Facebook' })).toHaveTextContent(
      'Facebook',
    )
    expect(screen.getByText('or')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Join here' }))

    expect(screen.getByRole('dialog', { name: 'Create a new account' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue with Facebook' })).toBeInTheDocument()
  })

  it('starts the Facebook login on click', async () => {
    auth.signInWithOAuth.mockResolvedValue({ data: {}, error: null })
    const { onClose, user } = renderModal()

    await user.click(screen.getByRole('button', { name: 'Continue with Facebook' }))

    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'facebook',
      options: { redirectTo: expect.stringContaining(window.location.origin) },
    })
    expect(screen.getByRole('button', { name: 'Continue with Facebook' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeDisabled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows the error that came back from the Google redirect', async () => {
    const { user } = renderModal('login', { initialErrorMsg: 'User denied access' })

    expect(screen.getByRole('alert')).toHaveTextContent('User denied access')

    await openEmailStep(user)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the email step after Continue with email', async () => {
    const { user } = renderModal()

    await openEmailStep(user)

    expect(
      screen.getByRole('dialog', { name: 'Continue with your email or username' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText('Email')).toHaveFocus()
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
    expect(screen.queryByLabelText('Full name')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('goes back from the email step', async () => {
    const { user } = renderModal()
    await openEmailStep(user)

    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(screen.getByRole('dialog', { name: 'Sign in to your account' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue with email/username' })).toBeInTheDocument()
  })

  it('keeps Sign in disabled until email and password are filled', async () => {
    const { user } = renderModal()
    await openEmailStep(user)
    const submitBtn = screen.getByRole('button', { name: 'Sign in' })

    expect(submitBtn).toBeDisabled()
    await user.type(screen.getByLabelText('Email'), 'maya@test.com')
    expect(submitBtn).toBeDisabled()
    await user.type(screen.getByLabelText('Password'), 'secret123')
    expect(submitBtn).toBeEnabled()
    await user.clear(screen.getByLabelText('Email'))
    expect(submitBtn).toBeDisabled()
  })

  it('toggles the password visibility', async () => {
    const { user } = renderModal()
    await openEmailStep(user)
    const passwordInput = screen.getByLabelText('Password')

    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(passwordInput).toHaveAttribute('type', 'text')

    await user.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(passwordInput).toHaveAttribute('type', 'password')
  })

  it('switches between sign in and join', async () => {
    const { user } = renderModal()

    await user.click(screen.getByRole('button', { name: 'Join here' }))
    expect(screen.getByRole('dialog', { name: 'Create a new account' })).toBeInTheDocument()
    await openEmailStep(user, 'Continue with email')
    expect(screen.getByRole('dialog', { name: 'Continue with your email' })).toBeInTheDocument()
    expect(screen.getByLabelText('Full name')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Join' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Forgot password?' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back' }))
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByRole('dialog', { name: 'Sign in to your account' })).toBeInTheDocument()
    await openEmailStep(user)
    expect(screen.queryByLabelText('Full name')).not.toBeInTheDocument()
  })

  it('validates the email and password length', async () => {
    const { user } = renderModal('signup')
    await openEmailStep(user, 'Continue with email')
    await user.type(screen.getByLabelText('Full name'), '   ')
    await fillLogin(user, { email: 'maya@test', password: 'short' })
    expect(screen.getByRole('button', { name: 'Join' })).toBeDisabled()

    await user.type(screen.getByLabelText('Full name'), 'Maya Cohen')
    await user.click(screen.getByRole('button', { name: 'Join' }))
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument()
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')

    expect(auth.signUp).not.toHaveBeenCalled()
  })

  it('signs in with email and password and closes', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { user: authUser, session: { access_token: 'token' } },
      error: null,
    })
    const { onClose, user } = renderModal()
    await openEmailStep(user)

    await fillLogin(user, { email: '  maya@test.com ' })
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'maya@test.com',
      password: 'secret123',
    })
    expect(onClose).toHaveBeenCalled()
    expect(store.getState().userModule.user).toMatchObject({
      id: 'auth-1',
      email: 'maya@test.com',
      fullname: 'Maya Cohen',
    })
  })

  it('signs up with full name, email and password', async () => {
    auth.signUp.mockResolvedValue({
      data: { user: authUser, session: { access_token: 'token' } },
      error: null,
    })
    const { onClose, user } = renderModal('signup')
    await openEmailStep(user, 'Continue with email')

    await user.type(screen.getByLabelText('Full name'), 'Maya Cohen')
    await fillLogin(user)
    await user.click(screen.getByRole('button', { name: 'Join' }))

    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'maya@test.com',
      password: 'secret123',
      options: { data: { fullname: 'Maya Cohen' } },
    })
    expect(onClose).toHaveBeenCalled()
    expect(store.getState().userModule.user).toMatchObject({ id: 'auth-1', fullname: 'Maya Cohen' })
  })

  it('shows the error returned by Supabase', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: new Error('Invalid login credentials'),
    })
    const { onClose, user } = renderModal()
    await openEmailStep(user)

    await fillLogin(user)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid login credentials')
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
    expect(onClose).not.toHaveBeenCalled()
    expect(store.getState().userModule.user).toBeNull()
  })

  it('disables the submit button while sending', async () => {
    let resolveSignIn
    auth.signInWithPassword.mockReturnValue(
      new Promise((resolve) => {
        resolveSignIn = resolve
      }),
    )
    const { onClose, user } = renderModal()
    await openEmailStep(user)
    const submitBtn = screen.getByRole('button', { name: 'Sign in' })

    await fillLogin(user)
    await user.click(submitBtn)

    expect(submitBtn).toBeDisabled()
    expect(submitBtn).toHaveTextContent('Signing in...')
    expect(onClose).not.toHaveBeenCalled()

    resolveSignIn({ data: { user: authUser, session: {} }, error: null })
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('closes on outside click and on Escape', async () => {
    const { onClose, user } = renderModal()

    await user.click(screen.getByRole('heading', { name: 'Success starts here' }))
    await openEmailStep(user)
    await user.click(screen.getByLabelText('Email'))
    expect(onClose).not.toHaveBeenCalled()

    await user.click(document.body)
    expect(onClose).toHaveBeenCalledTimes(1)

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
