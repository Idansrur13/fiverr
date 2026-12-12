import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { StatCard } from '../cmps/StatCard'
import { sellerService } from '../services/seller.service'

const STATUS_LABELS = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In progress',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

const priceFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const dateFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

export function SellerDashboardPage() {
  const [stats, setStats] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let isCancelled = false

    sellerService
      .getStats()
      .then((loadedStats) => {
        if (!isCancelled) setStats(loadedStats)
      })
      .catch(() => {
        if (!isCancelled) setErrorMsg('Could not load your dashboard, please try again')
      })

    return () => {
      isCancelled = true
    }
  }, [])

  return (
    <section className="seller-dashboard-page">
      <h1 className="page-title">Dashboard</h1>

      {errorMsg ? (
        <p className="seller-dashboard-error" role="alert">
          {errorMsg}
        </p>
      ) : !stats ? (
        <p className="seller-dashboard-msg">Loading...</p>
      ) : (
        <>
          <ul className="stat-cards" aria-label="Business summary">
            <StatCard
              label="Net income"
              value={priceFormatter.format(stats.netIncome)}
              note="From completed orders"
            />
            <StatCard
              label="Expected income"
              value={priceFormatter.format(stats.expectedIncome)}
              note="From orders in progress and delivered"
            />
            <StatCard label="Active orders" value={stats.activeOrders} />
            <StatCard label="Completed orders" value={stats.completedOrders} />
            <StatCard
              label="Rating"
              value={stats.rating === null ? '-' : `★ ${stats.rating.toFixed(1)}`}
              note={stats.reviewsCount ? `${stats.reviewsCount} reviews` : 'No reviews yet'}
            />
          </ul>

          <section className="latest-orders" aria-labelledby="latest-orders-title">
            <header className="latest-orders-header">
              <h2 id="latest-orders-title">Latest orders</h2>
              <Link to="/seller/orders">View all orders</Link>
            </header>

            {stats.latestOrders.length ? (
              <ul className="latest-orders-list">
                {stats.latestOrders.map((order) => (
                  <li key={order.id} className="latest-order">
                    {order.gig.imgUrl ? (
                      <img src={order.gig.imgUrl} alt="" className="latest-order-img" />
                    ) : (
                      <span className="latest-order-img" />
                    )}
                    <div className="latest-order-info">
                      <p className="latest-order-title">{order.gig.title}</p>
                      <p className="latest-order-meta">
                        {order.buyer.fullname} · {dateFormatter.format(new Date(order.createdAt))}
                      </p>
                    </div>
                    <span className={`latest-order-status status-${order.status.toLowerCase()}`}>
                      {STATUS_LABELS[order.status]}
                    </span>
                    <span className="latest-order-price">{priceFormatter.format(order.price)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="latest-orders-empty">
                <p>No orders yet. Your orders will show up here once buyers order your gigs.</p>
                <Link to="/seller/gigs" className="latest-orders-empty-link">
                  Go to my gigs
                </Link>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  )
}
