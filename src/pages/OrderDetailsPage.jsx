import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { DeliveryForm } from '../cmps/DeliveryForm'
import { DeliveryList } from '../cmps/DeliveryList'
import { DeliveryCountdown } from '../cmps/DeliveryCountdown'
import { OrderActivity } from '../cmps/OrderActivity'
import { OrderTimeline } from '../cmps/OrderTimeline'
import { ReviewForm } from '../cmps/ReviewForm'
import { ReviewPreview } from '../cmps/ReviewPreview'
import { orderService } from '../services/order.service'
import { userService } from '../services/user.service'
import { formatPrice } from '../../shared/pricing.service.js'

function getErrorMessage(error) {
  const status = error?.status || error?.response?.status
  if (
    status === 404 ||
    error?.code === 'NOT_FOUND' ||
    /^Cannot find .+ in orderDB$/.test(error?.message || '')
  ) {
    return 'Order not found.'
  }
  if (status === 403 || error?.code === 'FORBIDDEN') {
    return 'You do not have permission to view this order.'
  }
  return 'Could not load this order. Please try again.'
}

function getPartyId(order, role) {
  return order[`${role}Id`] || order[role]?.id
}

function formatDate(value) {
  if (value == null || value === '') return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date)
}

function getDeliveryDays(order) {
  const packageDays = Number(order.package?.daysToMake)
  if (Number.isFinite(packageDays) && packageDays > 0) return packageDays
  if (order.createdAt == null || order.dueAt == null) return '—'

  const duration = new Date(order.dueAt).getTime() - new Date(order.createdAt).getTime()
  if (!Number.isFinite(duration) || duration < 0) return '—'
  return Math.ceil(duration / (24 * 60 * 60 * 1000))
}

function getPriceBreakdown(order) {
  const price = Number(order.price ?? order.package?.price ?? order.gig?.price)
  const safePrice = Number.isFinite(price) ? price : 0
  const serviceFee = Number(order.serviceFee)
  const safeServiceFee = Number.isFinite(serviceFee) ? serviceFee : 0
  const total = Number(order.total)

  return {
    price: safePrice,
    serviceFee: safeServiceFee,
    total: Number.isFinite(total) ? total : safePrice + safeServiceFee,
  }
}

export function OrderDetailsPage() {
  const { id, orderId } = useParams()
  const orderIdFromUrl = orderId || id
  const { state } = useLocation()
  const [order, setOrder] = useState(null)
  const [loadState, setLoadState] = useState({ orderId: null, isLoading: true, error: '' })
  const [isDeliveryFormOpen, setIsDeliveryFormOpen] = useState(false)
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false)
  const [isRevisionFormOpen, setIsRevisionFormOpen] = useState(false)
  const [revisionMessage, setRevisionMessage] = useState('')
  const [orderActionError, setOrderActionError] = useState('')

  useEffect(() => {
    if (!orderIdFromUrl) return

    let isCancelled = false

    orderService
      .getById(orderIdFromUrl)
      .then((loadedOrder) => {
        if (isCancelled) return
        if (!loadedOrder) {
          setLoadState({ orderId: orderIdFromUrl, isLoading: false, error: 'Order not found.' })
          return
        }

        const userId = userService.getLoggedinUser()?.id
        const isOrderParty =
          userId &&
          (getPartyId(loadedOrder, 'buyer') === userId ||
            getPartyId(loadedOrder, 'seller') === userId)
        if (!isOrderParty) {
          setLoadState({
            orderId: orderIdFromUrl,
            isLoading: false,
            error: 'You do not have permission to view this order.',
          })
          return
        }

        setOrder(loadedOrder)
        setLoadState({ orderId: orderIdFromUrl, isLoading: false, error: '' })
      })
      .catch((error) => {
        if (!isCancelled) {
          setLoadState({
            orderId: orderIdFromUrl,
            isLoading: false,
            error: getErrorMessage(error),
          })
        }
      })

    return () => {
      isCancelled = true
    }
  }, [orderIdFromUrl])

  const isCurrentOrderLoading =
    Boolean(orderIdFromUrl) && (loadState.orderId !== orderIdFromUrl || loadState.isLoading)

  if (!orderIdFromUrl) {
    return (
      <section className="order-details-page">
        <h1 className="page-title">Order details</h1>
        <p className="order-details-error" role="alert">
          Order not found.
        </p>
        <Link to="/orders">Back to orders</Link>
      </section>
    )
  }

  if (isCurrentOrderLoading) {
    return (
      <section className="order-details-page">
        <p className="order-details-message" role="status">
          Loading order...
        </p>
      </section>
    )
  }

  if (loadState.error) {
    return (
      <section className="order-details-page">
        <h1 className="page-title">Order details</h1>
        <p className="order-details-error" role="alert">
          {loadState.error}
        </p>
        <Link to="/orders">Back to orders</Link>
      </section>
    )
  }

  if (!order) return null

  const { price, serviceFee, total } = getPriceBreakdown(order)
  const gigId = order.gigId || order.gig?.id
  const currentUserId = userService.getLoggedinUser()?.id
  const isBuyer = currentUserId && getPartyId(order, 'buyer') === currentUserId
  const isSeller = currentUserId && getPartyId(order, 'seller') === currentUserId
  const deliveries = order.deliveries || []
  const revisionsRemaining = Math.max(
    0,
    Number(order.package?.revisions || 0) - Number(order.revisionsUsed || 0),
  )
  const itemName =
    order.package?.title || order.package?.tier || order.gig?.title || order.title || 'Order item'
  const otherParty = isBuyer ? order.seller : order.buyer
  const otherPartyLabel = isBuyer ? 'Seller' : 'Buyer'
  const quantity = Number.isFinite(Number(order.quantity)) ? Number(order.quantity) : 1
  const deliveryDays = getDeliveryDays(order)
  const hasDelivery =
    Boolean(order.deliveredAt) || (Array.isArray(order.deliveries) && order.deliveries.length > 0)
  const canWriteReview = isBuyer && order.status === 'COMPLETED' && !order.review

  function handleReviewSuccess(review) {
    setOrder((currentOrder) => ({ ...currentOrder, review }))
  }

  async function handleOrderStatus(status, message) {
    setIsUpdatingOrder(true)
    setOrderActionError('')
    try {
      const role = isBuyer ? 'buyer' : 'seller'
      const updatedOrder =
        message === undefined
          ? await orderService.updateStatus(order.id, status, role)
          : await orderService.updateStatus(order.id, status, role, { message })
      setOrder(updatedOrder)
      setIsRevisionFormOpen(false)
      setRevisionMessage('')
    } catch (error) {
      setOrderActionError(error?.message || 'Could not update this order. Please try again.')
    } finally {
      setIsUpdatingOrder(false)
    }
  }

  async function handleDeliverySubmit(delivery) {
    const updatedOrder = await orderService.addDelivery(order.id, delivery)
    setOrder(updatedOrder)
    setIsDeliveryFormOpen(false)
  }

  return (
    <section className="order-details-page">
      {state?.paymentConfirmed && (
        <p className="order-details-confirmation" role="status">
          Your order has been placed successfully.
        </p>
      )}
      <header className="order-details-header">
        <div>
          <p className="order-details-eyebrow">Order details</p>
          <h1 className="page-title">{order.gig?.title || 'Your order'}</h1>
          <p className="order-details-number">Order #{order.id}</p>
        </div>
      </header>

      <div className="order-details-layout">
        <div className="order-details-main">
          <OrderTimeline status={order.status} />
          <OrderActivity order={order} />
          <section className="order-details-card" aria-labelledby="order-item-title">
            <h2 id="order-item-title">Order item</h2>
            <div className="order-details-table-wrapper">
              <table className="order-details-price-table">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">Quantity</th>
                    <th scope="col">Days</th>
                    <th scope="col">Price</th>
                    <th scope="col">Service fee</th>
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{itemName}</td>
                    <td>{quantity}</td>
                    <td>{deliveryDays}</td>
                    <td>{formatPrice(price, { withCents: true })}</td>
                    <td>{formatPrice(serviceFee, { withCents: true })}</td>
                    <td>{formatPrice(total, { withCents: true })}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <DeliveryList deliveries={deliveries} />
          {isSeller && order.status === 'IN_PROGRESS' && (
            <section className="order-details-card order-delivery-actions">
              {order.revisionMessage && (
                <div className="order-revision-request" role="note">
                  <h2>Revision requested</h2>
                  <p>{order.revisionMessage}</p>
                </div>
              )}
              {!isDeliveryFormOpen ? (
                <button
                  type="button"
                  className="order-details-action"
                  onClick={() => setIsDeliveryFormOpen(true)}
                >
                  Deliver now
                </button>
              ) : (
                <DeliveryForm
                  onSubmit={handleDeliverySubmit}
                  onCancel={() => setIsDeliveryFormOpen(false)}
                />
              )}
            </section>
          )}
          {isBuyer && order.status === 'DELIVERED' && (
            <section className="order-details-card order-delivery-actions">
              <h2>Review delivery</h2>
              <p>{revisionsRemaining} revision(s) remaining</p>
              {orderActionError && (
                <p className="order-details-error" role="alert">
                  {orderActionError}
                </p>
              )}
              <div className="order-delivery-buttons">
                <button
                  type="button"
                  className="order-details-action"
                  disabled={isUpdatingOrder}
                  onClick={() => handleOrderStatus('COMPLETED')}
                >
                  Accept &amp; Complete
                </button>
                <button
                  type="button"
                  className="order-details-action is-secondary"
                  disabled={isUpdatingOrder || revisionsRemaining === 0}
                  onClick={() => setIsRevisionFormOpen(true)}
                >
                  Request revision
                </button>
              </div>
              {isRevisionFormOpen && (
                <form
                  className="order-revision-form"
                  onSubmit={(event) => {
                    event.preventDefault()
                    handleOrderStatus('IN_PROGRESS', revisionMessage)
                  }}
                >
                  <label htmlFor="revision-message">Explain what needs to be revised</label>
                  <textarea
                    id="revision-message"
                    value={revisionMessage}
                    onChange={(event) => setRevisionMessage(event.target.value)}
                    required
                    disabled={isUpdatingOrder}
                    rows={4}
                  />
                  <div className="order-delivery-buttons">
                    <button
                      type="submit"
                      className="order-details-action"
                      disabled={isUpdatingOrder || !revisionMessage.trim()}
                    >
                      Send revision request
                    </button>
                    <button
                      type="button"
                      className="order-details-action is-secondary"
                      disabled={isUpdatingOrder}
                      onClick={() => setIsRevisionFormOpen(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}
          {order.review ? (
            <section className="order-details-card order-details-review" aria-label="Your review">
              <h2>Your review</h2>
              <ReviewPreview review={order.review} />
            </section>
          ) : (
            canWriteReview && <ReviewForm orderId={order.id} onSuccess={handleReviewSuccess} />
          )}
        </div>

        <aside className="order-details-summary" aria-labelledby="order-summary-title">
          <h2 id="order-summary-title">Order summary</h2>
          <div className="order-details-gig">
            {order.gig?.imgUrl && <img src={order.gig.imgUrl} alt="" />}
            <div>
              <h3>{order.gig?.title || itemName}</h3>
              <p>
                {otherPartyLabel}: {otherParty?.fullname || otherParty?.name || otherPartyLabel}
              </p>
            </div>
          </div>
          <dl>
            <div>
              <dt>Package</dt>
              <dd>{itemName}</dd>
            </div>
            <div>
              <dt>Delivery due</dt>
              <dd>{formatDate(order.dueAt)}</dd>
            </div>
            <div>
              <dt>Item</dt>
              <dd>{formatPrice(price, { withCents: true })}</dd>
            </div>
            <div>
              <dt>Service fee</dt>
              <dd>{formatPrice(serviceFee, { withCents: true })}</dd>
            </div>
            <div className="order-details-summary-total">
              <dt>Total</dt>
              <dd>{formatPrice(total, { withCents: true })}</dd>
            </div>
          </dl>
          <DeliveryCountdown dueAt={order.dueAt} status={order.status} hasDelivery={hasDelivery} />
          {isBuyer &&
            order.status === 'COMPLETED' &&
            (gigId ? (
              <Link className="order-details-again" to={`/gig/${gigId}`}>
                Order again
              </Link>
            ) : (
              <button className="order-details-again" type="button" disabled>
                Order again
              </button>
            ))}
        </aside>
      </div>
    </section>
  )
}
