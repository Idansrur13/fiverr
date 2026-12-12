import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { OrderTable } from '../cmps/OrderTable'
import { userService } from '../services/user.service'
import { loadOrders, updateOrderStatus } from '../store/order.actions'
import { isLateOrder } from '../../shared/order-status.js'

const STATUS_TABS = [
  { status: 'ACTIVE', label: 'Active' },
  { status: 'LATE', label: 'Late' },
  { status: 'DELIVERED', label: 'Delivered' },
  { status: 'COMPLETED', label: 'Completed' },
  { status: 'CANCELLED', label: 'Cancelled' },
]

function getInitialTab(tabParam) {
  const tab = STATUS_TABS.find(
    (item) => item.status.toLowerCase() === tabParam?.toLowerCase(),
  )
  return tab?.status || 'ACTIVE'
}

export function SellerOrdersPage() {
  const loggedinUser = userService.getLoggedinUser()
  const orders = useSelector((state) => state.orderModule.orders)
  const counts = useSelector((state) => state.orderModule.counts)
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedStatus = getInitialTab(searchParams.get('tab'))
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let isCancelled = false

    loadOrders({ sellerId: loggedinUser.id }, () => !isCancelled)
      .catch(() => {
        if (!isCancelled) setErrorMsg('Could not load your orders. Please try again.')
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [loggedinUser.id])

  async function onUpdateOrderStatus(orderId, status) {
    const updatedOrder = await updateOrderStatus(orderId, status)
    selectTab(
      ['PENDING', 'IN_PROGRESS'].includes(updatedOrder.status) ? 'ACTIVE' : updatedOrder.status,
    )
  }

  const sellerOrders = orders.filter((order) => order.seller?.id === loggedinUser.id)
  const sortedOrders = [...sellerOrders].sort(
    (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
  )
  const visibleOrders = sortedOrders.filter((order) => {
    if (selectedStatus === 'ACTIVE') return ['PENDING', 'IN_PROGRESS'].includes(order.status)
    if (selectedStatus === 'LATE') return isLateOrder(order)
    return order.status === selectedStatus
  })
  const selectedTab = STATUS_TABS.find((tab) => tab.status === selectedStatus)

  function selectTab(status) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('tab', status.toLowerCase())
      return next
    })
  }

  function getOrdersCount(status) {
    if (Number.isFinite(counts?.[status])) return counts[status]
    if (status === 'ACTIVE') {
      if (Number.isFinite(counts?.PENDING) && Number.isFinite(counts?.IN_PROGRESS)) {
        return counts.PENDING + counts.IN_PROGRESS
      }
      return sortedOrders.filter((order) =>
        ['PENDING', 'IN_PROGRESS'].includes(order.status),
      ).length
    }
    if (status === 'LATE') return sortedOrders.filter((order) => isLateOrder(order)).length
    return sortedOrders.filter((order) => order.status === status).length
  }

  return (
    <section className="seller-orders-page">
      <header className="seller-orders-header">
        <h1 className="page-title">Manage Orders</h1>
      </header>

      <div className="seller-order-tabs" role="tablist" aria-label="Order status">
        {STATUS_TABS.map(({ status, label }) => (
          <button
            key={status}
            id={`seller-order-tab-${status.toLowerCase()}`}
            type="button"
            role="tab"
            className="seller-order-tab"
            aria-selected={status === selectedStatus}
            aria-controls="seller-orders-panel"
            onClick={() => selectTab(status)}
          >
            {label} <span className="seller-order-tab-count">{getOrdersCount(status)}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <p className="seller-orders-error" role="alert">
          {errorMsg}
        </p>
      )}

      <section
        id="seller-orders-panel"
        className="seller-orders-panel"
        role="tabpanel"
        aria-labelledby={`seller-order-tab-${selectedStatus.toLowerCase()}`}
      >
        <h2 className="seller-orders-panel-title">{selectedTab.label} orders</h2>
        {isLoading ? (
          <p className="seller-orders-message">Loading orders...</p>
        ) : visibleOrders.length ? (
          <OrderTable orders={visibleOrders} onUpdateStatus={onUpdateOrderStatus} />
        ) : (
          <p className="seller-orders-message">
            No {selectedTab.label.toLowerCase()} orders to show
          </p>
        )}
      </section>
    </section>
  )
}
