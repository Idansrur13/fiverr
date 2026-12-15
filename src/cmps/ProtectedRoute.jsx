import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { closeLoginModal, openLoginModal, refreshUser } from '../store/user.actions'

export function ProtectedRoute({ children, isSellerOnly = false }) {
  const user = useSelector((storeState) => storeState.userModule.user)
  const isAuthChecked = useSelector((storeState) => storeState.userModule.isAuthChecked)
  const isLoggedIn = Boolean(user)
  const isSellerUnknown = isSellerOnly && isLoggedIn && user.isSeller === undefined
  const [sellerCheckCount, setSellerCheckCount] = useState(0)
  const [isSellerCheckFailed, setIsSellerCheckFailed] = useState(false)

  useEffect(() => {
    if (!isAuthChecked || isLoggedIn) return
    openLoginModal('login')
    return () => closeLoginModal()
  }, [isAuthChecked, isLoggedIn])

  useEffect(() => {
    if (!isSellerUnknown) return
    let isCancelled = false
    refreshUser().catch(() => {
      if (!isCancelled) setIsSellerCheckFailed(true)
    })
    return () => {
      isCancelled = true
    }
  }, [isSellerUnknown, sellerCheckCount])

  function retrySellerCheck() {
    setIsSellerCheckFailed(false)
    setSellerCheckCount((prevCount) => prevCount + 1)
  }

  if (user) {
    if (!isSellerOnly || user.isSeller) return children
    if (user.isSeller === false) return <Navigate to="/start_selling" replace />
    if (!isSellerCheckFailed) return <p className="protected-route-message">Loading...</p>

    return (
      <section className="protected-route">
        <h1 className="page-title">Something went wrong</h1>
        <p role="alert">Could not load your account. Please try again.</p>
        <div className="protected-route-actions">
          <button type="button" className="protected-route-sign-in" onClick={retrySellerCheck}>
            Try again
          </button>
          <Link to="/">Back to home</Link>
        </div>
      </section>
    )
  }

  if (!isAuthChecked) {
    return <p className="protected-route-message">Loading...</p>
  }

  return (
    <section className="protected-route">
      <h1 className="page-title">Sign in to continue</h1>
      <p>You need to be signed in to see this page.</p>
      <div className="protected-route-actions">
        <button
          type="button"
          className="protected-route-sign-in"
          onClick={() => openLoginModal('login')}
        >
          Sign in
        </button>
        <Link to="/">Back to home</Link>
      </div>
    </section>
  )
}
