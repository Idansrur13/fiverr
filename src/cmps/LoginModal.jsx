import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Check, Eye, EyeOff, Mail, X } from 'lucide-react'
import { login, loginWithProvider, signup } from '../store/user.actions'
import { GoogleIcon } from './GoogleIcon'
import { FacebookIcon } from './FacebookIcon'

const PASSWORD_MIN_LENGTH = 8
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BANNER_IMG_URL = 'https://picsum.photos/id/180/900/1256'

const BANNER_ITEMS = [
  'Over 700 categories',
  'Quality work done faster',
  'Access to talent and businesses across the globe',
]

const TEXTS = {
  login: {
    title: 'Sign in to your account',
    emailTitle: 'Continue with your email or username',
    emailOption: 'Continue with email/username',
    submit: 'Sign in',
    sending: 'Signing in...',
    switchPrompt: "Don't have an account?",
    switchAction: 'Join here',
  },
  signup: {
    title: 'Create a new account',
    emailTitle: 'Continue with your email',
    emailOption: 'Continue with email',
    submit: 'Join',
    sending: 'Joining...',
    switchPrompt: 'Already have an account?',
    switchAction: 'Sign in',
  },
}

export function LoginModal({ mode: initialMode = 'login', initialErrorMsg = '', onClose }) {
  const [mode, setMode] = useState(initialMode)
  const [isEmailStep, setIsEmailStep] = useState(false)
  const [fields, setFields] = useState({ fullname: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [submitErrorMsg, setSubmitErrorMsg] = useState(initialErrorMsg)
  const [isSending, setIsSending] = useState(false)
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [isPasswordShown, setIsPasswordShown] = useState(false)
  const panelRef = useRef(null)
  const mainRef = useRef(null)
  const isSignup = mode === 'signup'
  const texts = TEXTS[mode]
  const isFilled =
    !!fields.email.trim() && !!fields.password && (!isSignup || !!fields.fullname.trim())

  useEffect(() => {
    function onMouseDown(ev) {
      if (!panelRef.current?.contains(ev.target)) onClose()
    }
    function onKeyDown(ev) {
      if (ev.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [])

  useEffect(() => {
    const selector = isEmailStep ? 'input' : '.login-option-btn'
    mainRef.current?.querySelector(selector)?.focus()
  }, [mode, isEmailStep])

  function handleChange({ target }) {
    setFields((prevFields) => ({ ...prevFields, [target.name]: target.value }))
    setErrors((prevErrors) => ({ ...prevErrors, [target.name]: '' }))
  }

  function switchMode() {
    setMode(isSignup ? 'login' : 'signup')
    setIsEmailStep(false)
    setErrors({})
    setSubmitErrorMsg('')
  }

  function openEmailStep() {
    setIsEmailStep(true)
    setSubmitErrorMsg('')
  }

  async function handleProviderLogin(provider) {
    setIsRedirecting(true)
    setSubmitErrorMsg('')
    try {
      await loginWithProvider(provider)
    } catch (err) {
      setSubmitErrorMsg(err.message || 'Something went wrong. Please try again.')
      setIsRedirecting(false)
    }
  }

  function goBack() {
    setIsEmailStep(false)
    setErrors({})
    setSubmitErrorMsg('')
  }

  async function handleSubmit(ev) {
    ev.preventDefault()
    const newErrors = validate(fields)
    setErrors(newErrors)
    if (Object.values(newErrors).some(Boolean)) return

    const email = fields.email.trim()
    setIsSending(true)
    setSubmitErrorMsg('')
    try {
      if (isSignup) {
        await signup({ fullname: fields.fullname.trim(), email, password: fields.password })
      } else {
        await login({ email, password: fields.password })
      }
      onClose()
    } catch (err) {
      setSubmitErrorMsg(err.message || 'Something went wrong. Please try again.')
      setIsSending(false)
    }
  }

  return createPortal(
    <div className="login-modal">
      <div className="login-modal-backdrop" aria-hidden="true" />
      <div
        className="login-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-modal-title"
        ref={panelRef}
      >
        <aside className="login-modal-banner">
          <img src={BANNER_IMG_URL} alt="" />
          <h2>Success starts here</h2>
          <ul>
            {BANNER_ITEMS.map((item) => (
              <li key={item}>
                <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </aside>

        <div className="login-modal-main" ref={mainRef}>
          <button
            type="button"
            className="login-modal-close"
            aria-label="Close"
            onClick={() => onClose()}
          >
            <X size={20} />
          </button>

          {isEmailStep ? (
            <>
              <button type="button" className="login-back-btn" onClick={goBack}>
                <ArrowLeft size={16} aria-hidden="true" />
                Back
              </button>
              <h2 id="login-modal-title">{texts.emailTitle}</h2>

              <form className="login-form" onSubmit={handleSubmit} noValidate>
                {isSignup && (
                  <div className="login-field">
                    <label htmlFor="login-fullname">Full name</label>
                    <input
                      id="login-fullname"
                      name="fullname"
                      autoComplete="name"
                      value={fields.fullname}
                      onChange={handleChange}
                    />
                  </div>
                )}

                <div className="login-field">
                  <label htmlFor="login-email">Email</label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={fields.email}
                    onChange={handleChange}
                    aria-invalid={!!errors.email}
                    aria-describedby="login-email-error"
                  />
                  <p id="login-email-error" className="login-field-error">
                    {errors.email}
                  </p>
                </div>

                <div className="login-field">
                  <label htmlFor="login-password">Password</label>
                  <div className="login-password-input">
                    <input
                      id="login-password"
                      name="password"
                      type={isPasswordShown ? 'text' : 'password'}
                      autoComplete={isSignup ? 'new-password' : 'current-password'}
                      value={fields.password}
                      onChange={handleChange}
                      aria-invalid={!!errors.password}
                      aria-describedby="login-password-error"
                    />
                    <button
                      type="button"
                      className="login-password-toggle"
                      aria-label={isPasswordShown ? 'Hide password' : 'Show password'}
                      aria-pressed={isPasswordShown}
                      onClick={() => setIsPasswordShown((prevIsShown) => !prevIsShown)}
                    >
                      {isPasswordShown ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                  </div>
                  <p id="login-password-error" className="login-field-error">
                    {errors.password}
                  </p>
                  {!isSignup && (
                    <button type="button" className="login-forgot" disabled>
                      Forgot password?
                    </button>
                  )}
                </div>

                {submitErrorMsg && (
                  <p className="login-submit-error" role="alert">
                    {submitErrorMsg}
                  </p>
                )}

                <button type="submit" className="login-submit" disabled={!isFilled || isSending}>
                  {isSending ? texts.sending : texts.submit}
                </button>
              </form>
            </>
          ) : (
            <>
              <h2 id="login-modal-title">{texts.title}</h2>
              <p className="login-switch">
                {texts.switchPrompt}{' '}
                <button type="button" onClick={switchMode}>
                  {texts.switchAction}
                </button>
              </p>
              <div className="login-options">
                <button
                  type="button"
                  className="login-option-btn"
                  disabled={isRedirecting}
                  onClick={() => handleProviderLogin('google')}
                >
                  <GoogleIcon />
                  <span>Continue with Google</span>
                </button>
                <button
                  type="button"
                  className="login-option-btn"
                  disabled={isRedirecting}
                  onClick={openEmailStep}
                >
                  <Mail size={16} aria-hidden="true" />
                  <span>{texts.emailOption}</span>
                </button>
              </div>
              <p className="login-divider">or</p>
              <div className="login-social-row">
                <button
                  type="button"
                  className="login-option-btn"
                  aria-label="Continue with Facebook"
                  disabled={isRedirecting}
                  onClick={() => handleProviderLogin('facebook')}
                >
                  <FacebookIcon />
                  <span>Facebook</span>
                </button>
              </div>
              {submitErrorMsg && (
                <p className="login-submit-error" role="alert">
                  {submitErrorMsg}
                </p>
              )}
            </>
          )}

          <p className="login-terms">
            By joining, you agree to our <span className="login-terms-link">Terms of Service</span>{' '}
            and to occasionally receive emails from us. Please read our{' '}
            <span className="login-terms-link">Privacy Policy</span> to learn how we use your
            personal data.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function validate({ email, password }) {
  return {
    email: EMAIL_PATTERN.test(email.trim()) ? '' : 'Enter a valid email',
    password:
      password.length >= PASSWORD_MIN_LENGTH
        ? ''
        : `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
  }
}
