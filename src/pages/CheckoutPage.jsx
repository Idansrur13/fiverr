import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import { OrderSummary } from '../cmps/OrderSummary'
import { SellerBadge } from '../cmps/SellerBadge'
import { gigService } from '../services/gig.service'
import { calcOrderTotal } from '../../shared/pricing.service'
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
  const requestedQuantity = Number.parseInt(searchParams.get('quantity') || '1', 10)
  const quantity =
    Number.isSafeInteger(requestedQuantity) && requestedQuantity > 0 ? requestedQuantity : 1
  const extraIds = (searchParams.get('extras') || '').split(',').filter(Boolean)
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
        const nextParams = new URLSearchParams(current)
        nextParams.set('package', defaultPackage.tier || defaultPackage.id)
        return nextParams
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
  const sellerRating = gig.owner?.rating
  const sellerReviewCount = gig.reviews?.length || 0

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting || !isLoggedIn || isOwnGig) return

    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const order = await addOrder({
        gig,
        buyer,
        pkg: selectedPkg,
        quantity,
        extraIds: selectedExtras.map((extra) => extra.id),
      })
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

  const deliveryDays = totals.daysToMake ?? (selectedPkg || gig).daysToMake

  return (
    <section className="checkout-page">
      <header className="checkout-page-header">
        <h1>Checkout</h1>
      </header>

      <form className="checkout-layout" onSubmit={handleSubmit}>
        <div className="checkout-left-column">
          <section
            className="checkout-order-details"
            aria-labelledby="checkout-order-details-title"
          >
            <h2 id="checkout-order-details-title">Order details</h2>
            <div className="checkout-gig">
              {gig.images?.[0] && (
                <img
                  src={gig.images[0]}
                  alt={`${gig.title} thumbnail`}
                  className="checkout-gig-image"
                />
              )}
              <h3>{gig.title}</h3>
            </div>
            <div className="checkout-package-meta">
              <span>{selectedPkg?.title || selectedPkg?.tier || 'Gig'}</span>
              <span>
                {deliveryDays} {deliveryDays === 1 ? 'day' : 'days'} delivery
              </span>
              {selectedPkg?.revisions !== undefined && (
                <span>
                  {selectedPkg.revisions} {selectedPkg.revisions === 1 ? 'revision' : 'revisions'}
                </span>
              )}
            </div>
            {selectedPkg?.features?.length > 0 && (
              <details className="checkout-package-features">
                <summary>
                  Package features
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <ul>
                  {selectedPkg.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              </details>
            )}
            {gig.owner && (
              <div className="checkout-seller">
                {gig.owner.imgUrl && <img src={gig.owner.imgUrl} alt="" />}
                <div>
                  <strong>{gig.owner.fullname}</strong>
                  <SellerBadge
                    level={gig.owner.level}
                    rating={sellerRating}
                    reviewsCount={sellerReviewCount}
                    showReviews={false}
                  />
                </div>
              </div>
            )}
          </section>

          <section className="checkout-payment-methods" aria-labelledby="checkout-payment-title">
            <h2 id="checkout-payment-title">Payment methods</h2>
            <p className="checkout-demo-note">
              Demo payment only. No real payment details are requested or stored.
            </p>
            <fieldset className="checkout-payment-options">
              <legend>Choose a payment method</legend>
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
          </section>
        </div>

        <aside className="checkout-summary-column" aria-label="Payment summary">
          <section className="checkout-payment-card">
            <div className="checkout-pay-total">
              <span>Total</span>
              <strong>${totals.total.toFixed(2)}</strong>
            </div>
            {submitError && (
              <p className="checkout-error" role="alert">
                {submitError}
              </p>
            )}
            <div className="checkout-pay-action">
              <button
                className="checkout-pay-button"
                type="submit"
                disabled={!isLoggedIn || isOwnGig || isSubmitting}
              >
                {isSubmitting ? 'Processing...' : `Pay $${totals.total.toFixed(2)}`}
              </button>
            </div>
            <p className="checkout-terms">
              By clicking the button, you agree to makerr&apos;s Terms of Service and Payment Terms
            </p>
            <p className="checkout-safe-payment">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>Safe and secure payment</span>
            </p>
          </section>

          <OrderSummary
            gig={gig}
            pkg={selectedPkg}
            quantity={quantity}
            extras={selectedExtras}
            serviceFee={totals.serviceFee}
            total={totals.total}
            daysToMake={deliveryDays}
          />
        </aside>
      </form>
    </section>
  )
}
