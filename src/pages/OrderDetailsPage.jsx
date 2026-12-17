import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { DeliveryCountdown } from '../cmps/DeliveryCountdown'
import { OrderActions } from '../cmps/OrderActions'
import { OrderActivity } from '../cmps/OrderActivity'
import { OrderTimeline } from '../cmps/OrderTimeline'
import { ReviewForm } from '../cmps/ReviewForm'
import { ReviewPreview } from '../cmps/ReviewPreview'
import { orderService } from '../services/order.service'
import { userService } from '../services/user.service'
import { updateOrderStatus } from '../store/order.actions'
import { formatPrice, roundToCents } from '../../shared/pricing.service.js'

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

function getExtras(order) {
  return Array.isArray(order.extras) ? order.extras : []
}

function getDeliveryDays(order) {
  const packageDays = Number(order.package?.daysToMake)
  if (Number.isFinite(packageDays) && packageDays > 0) {
    return getExtras(order).reduce((sum, extra) => sum + Number(extra.extraDays || 0), packageDays)
  }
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
  const extrasPrice = getExtras(order).reduce((sum, extra) => sum + Number(extra.price || 0), 0)

  return {
    price: safePrice,
    itemPrice: roundToCents(safePrice - extrasPrice),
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

  const { price, itemPrice, serviceFee, total } = getPriceBreakdown(order)
  const extras = getExtras(order)
  const gigId = order.gigId || order.gig?.id
  const currentUserId = userService.getLoggedinUser()?.id
  const isBuyer = currentUserId && getPartyId(order, 'buyer') === currentUserId
  const isSeller = currentUserId && getPartyId(order, 'seller') === currentUserId
  const itemName =
    order.package?.title || order.package?.tier || order.gig?.title || order.title || 'Order item'
  const otherParty = isBuyer ? order.seller : order.buyer
  const otherPartyLabel = isBuyer ? 'Seller' : 'Buyer'
  const quantity = Number.isFinite(Number(order.quantity)) ? Number(order.quantity) : 1
  const deliveryDays = getDeliveryDays(order)
  const hasDelivery =
    Boolean(order.deliveredAt) || (Array.isArray(order.deliveries) && order.deliveries.length > 0)
  const canWriteReview = isBuyer && order.status === 'COMPLETED' && !order.review

  async function handleUpdateStatus(orderId, status) {
    const updatedOrder = await updateOrderStatus(orderId, status)
    // The status, the timeline and the activity update in place, without a reload
    setOrder((currentOrder) => ({ ...currentOrder, ...updatedOrder }))
  }

  function handleReviewSuccess(review) {
    setOrder((currentOrder) => ({ ...currentOrder, review }))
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
                    <td>
                      {itemName}
                      {extras.length > 0 && (
                        <ul className="order-details-extras" aria-label="Extras">
                          {extras.map((extra) => (
                            <li key={extra.id}>+ {extra.title}</li>
                          ))}
                        </ul>
                      )}
                    </td>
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
              <dd>
                {itemName}
                {quantity > 1 && ` × ${quantity}`}
              </dd>
            </div>
            <div>
              <dt>Delivery due</dt>
              <dd>{formatDate(order.dueAt)}</dd>
            </div>
            <div>
              <dt>Item</dt>
              <dd>{formatPrice(itemPrice, { withCents: true })}</dd>
            </div>
            {extras.map((extra) => (
              <div key={extra.id}>
                <dt>{extra.title}</dt>
                <dd>{formatPrice(extra.price, { withCents: true })}</dd>
              </div>
            ))}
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
          {isSeller && !isBuyer && (
            <OrderActions
              order={order}
              onUpdateStatus={handleUpdateStatus}
              className="order-details-actions"
            />
          )}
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
