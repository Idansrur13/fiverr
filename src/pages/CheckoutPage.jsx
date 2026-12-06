import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CheckoutSteps } from '../cmps/CheckoutSteps'
import { OrderSummary } from '../cmps/OrderSummary'
import { gigService } from '../services/gig.service'
import { calcOrderTotal, MAX_ORDER_QUANTITY } from '../../shared/pricing.service'
import { findPackage } from '../services/package.service'
import { userService } from '../services/user.service'
import { addOrder } from '../store/order.actions'

export function CheckoutPage() {
  const { gigId } = useParams()
  const { state } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const [gig, setGig] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [submitError, setSubmitError] = useState(null)
  const [paymentMethod, setPaymentMethod] = useState('cards')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const packages = gig?.packages || []
  const requestedPkg =
    findPackage(packages, searchParams.get('package')) || findPackage(packages, state?.packageId)
  const selectedPkg = requestedPkg || packages[0] || null
  const parsedQuantity = Number.parseInt(searchParams.get('quantity') || '1', 10)
<<<<<<< HEAD
  const quantity = Number.isSafeInteger(parsedQuantity)
    ? Math.min(MAX_ORDER_QUANTITY, Math.max(1, parsedQuantity))
    : 1
=======
  const quantity = Number.isSafeInteger(parsedQuantity) ? Math.max(1, parsedQuantity) : 1
>>>>>>> a2264fe7adfd6213e85026cb94fd6c02f1564d99
  const extraIds = (searchParams.get('extras') || '')
    .split(',')
    .filter(Boolean)
  const selectedExtras = (gig?.extras || []).filter((extra) => extraIds.includes(extra.id))

  useEffect(() => {
    let isCancelled = false

    async function loadGig() {
      setIsLoading(true)
      setLoadError(null)
      setGig(null)

      try {
        const loadedGig = await gigService.getById(gigId)
        if (!isCancelled) setGig(loadedGig)
      } catch (err) {
        if (!isCancelled) {
          setLoadError(
            err?.message?.startsWith('Cannot find')
              ? 'Gig not found'
              : 'Failed to load gig. Please try again later.',
          )
        }
      } finally {
        if (!isCancelled) setIsLoading(false)
      }
    }

    loadGig()
    return () => {
      isCancelled = true
    }
  }, [gigId])

  useEffect(() => {
    if (!gig || searchParams.has('package')) return
    const defaultPackage = findPackage(gig.packages || [], state?.packageId) || gig.packages?.[0]
    if (!defaultPackage) return

    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('package', defaultPackage.tier || defaultPackage.id)
        return next
      },
      { replace: true },
    )
  }, [gig, searchParams, setSearchParams, state?.packageId])

  if (isLoading) return <div className="loader">Loading checkout...</div>
  if (!gig)
    return (
      <section className="checkout-page">
        <p className="error-msg" role="alert">
          {loadError}
        </p>
        <Link to={`/gig/${gigId}`}>Back to gig</Link>
      </section>
    )

  const totals = calcOrderTotal(selectedPkg || gig, quantity, selectedExtras)
  const buyer = userService.getLoggedinUser()
  const isLoggedIn = Boolean(buyer?.id)
  const isOwnGig = isLoggedIn && buyer.id === gig.owner?.id

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting || !isLoggedIn || isOwnGig) return

    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const order = await addOrder({ gig, buyer, pkg: selectedPkg, quantity, extraIds })
      navigate(`/orders/${order.id}`, { state: { paymentConfirmed: true } })
    } catch (error) {
      setSubmitError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not complete the order. Please try again.',
      )
      setIsSubmitting(false)
    }
  }

  const packageQuery = searchParams.toString() ? `?${searchParams.toString()}` : ''

  return (
    <section className="checkout-page">
      <header className="checkout-page-header">
        <h1>Checkout</h1>
        <p>Review your order and choose a demo payment method.</p>
      </header>

      <div className="checkout-layout">
        <form className="checkout-payment-form" onSubmit={handleSubmit}>
          <CheckoutSteps
            activeStep={2}
            completedSteps={[1]}
            previousUrl={`/gig/${gig.id}${packageQuery}`}
          />
          <h2>Payment options</h2>
          <p className="checkout-demo-note">
            Demo payment only. No real payment details are requested or stored.
          </p>

          <fieldset className="checkout-payment-options">
            <legend>Choose a payment method</legend>
            <label>
              <input
                type="radio"
                name="paymentMethod"
                value="cards"
                checked={paymentMethod === 'cards'}
                onChange={() => setPaymentMethod('cards')}
              />
              <span>Credit &amp; Debit Cards</span>
            </label>
            <label>
              <input
                type="radio"
                name="paymentMethod"
                value="paypal"
                checked={paymentMethod === 'paypal'}
                onChange={() => setPaymentMethod('paypal')}
              />
              <span>PayPal</span>
            </label>
          </fieldset>

          {!isLoggedIn && (
            <p className="checkout-error" role="alert">
              Please log in to place an order.
            </p>
          )}
          {isOwnGig && (
            <p className="checkout-error" role="alert">
              You cannot order your own gig.
            </p>
          )}
          <div className="checkout-submit-area">
            {submitError && (
              <p className="checkout-error" role="alert">
                {submitError}
              </p>
            )}
            <button type="submit" disabled={!isLoggedIn || isOwnGig || isSubmitting}>
              {isSubmitting ? 'Processing...' : 'Confirm & Pay'}
            </button>
          </div>
        </form>

        <OrderSummary
          gig={gig}
          pkg={selectedPkg}
          quantity={quantity}
          extras={selectedExtras}
          {...totals}
        />
      </div>
    </section>
  )
}
