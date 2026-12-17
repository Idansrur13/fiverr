import { Link, useNavigate } from 'react-router-dom'
import { isLateOrder } from '../../shared/order-status.js'
import { formatPrice } from '../../shared/pricing.service.js'
import { OrderStatusBadge } from './OrderStatusBadge'

function formatDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date)
}

function OrderAgainLink({ gigId }) {
  if (!gigId) return null
  return (
    <Link
      className="buyer-order-again"
      to={`/gig/${gigId}`}
      onClick={(event) => event.stopPropagation()}
    >
      Order again
    </Link>
  )
}

export function OrderList({ orders }) {
  const navigate = useNavigate()

  function openOrder(orderId) {
    navigate(`/orders/${orderId}`)
  }

  function handleRowKeyDown(event, orderId) {
    if (event.target !== event.currentTarget) return

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openOrder(orderId)
    }
  }

  return (
    <div className="buyer-order-list">
      <div className="buyer-order-table-wrapper">
        <table className="buyer-order-table">
          <thead>
            <tr>
              <th scope="col">Gig</th>
              <th scope="col">Seller</th>
              <th scope="col" className="buyer-order-due">
                Due on
              </th>
              <th scope="col" className="buyer-order-total">
                Total
              </th>
              <th scope="col" className="buyer-order-status">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr
                key={order.id}
                tabIndex="0"
                onClick={() => openOrder(order.id)}
                onKeyDown={(event) => handleRowKeyDown(event, order.id)}
              >
                <td data-label="Gig">
                  <div className="buyer-order-gig">
                    {order.gig?.imgUrl && <img src={order.gig.imgUrl} alt="" />}
                    <span>{order.gig?.title || 'Gig'}</span>
                    {order.status === 'COMPLETED' && <OrderAgainLink gigId={order.gig?.id} />}
                  </div>
                </td>
                <td data-label="Seller">{order.seller?.fullname || 'Seller'}</td>
                <td
                  data-label="Due on"
                  className={`buyer-order-due order-due-date${isLateOrder(order) ? ' is-overdue' : ''}`}
                >
                  {formatDate(order.dueAt)}
                </td>
                <td data-label="Total" className="buyer-order-total">
                  {formatPrice(order.total ?? order.price, { withCents: true })}
                </td>
                <td data-label="Status" className="buyer-order-status">
                  <OrderStatusBadge status={order.status} dueAt={order.dueAt} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="buyer-order-cards">
        {orders.map((order) => (
          <article
            key={order.id}
            className="buyer-order-card"
            tabIndex="0"
            onClick={() => openOrder(order.id)}
            onKeyDown={(event) => handleRowKeyDown(event, order.id)}
          >
            <div className="buyer-order-card-gig">
              {order.gig?.imgUrl && <img src={order.gig.imgUrl} alt="" />}
              <h3>{order.gig?.title || 'Gig'}</h3>
            </div>
            <dl className="buyer-order-card-details">
              <div>
                <dt>Seller</dt>
                <dd>{order.seller?.fullname || 'Seller'}</dd>
              </div>
              <div>
                <dt>Due on</dt>
                <dd className={isLateOrder(order) ? 'order-due-date is-overdue' : 'order-due-date'}>
                  {formatDate(order.dueAt)}
                </dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>{formatPrice(order.total ?? order.price, { withCents: true })}</dd>
              </div>
            </dl>
            <div className="buyer-order-card-footer">
              <OrderStatusBadge status={order.status} dueAt={order.dueAt} />
              {order.status === 'COMPLETED' && <OrderAgainLink gigId={order.gig?.id} />}
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
