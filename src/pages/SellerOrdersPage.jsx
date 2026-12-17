import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { OrderTable } from '../cmps/OrderTable'
import { Pagination } from '../cmps/Pagination'
import { userService } from '../services/user.service'
import { loadOrders, updateOrderStatus } from '../store/order.actions'
import {
  ACTIVE_ORDER_STATUSES,
  getOrderCounts,
  isOrderInStatus,
} from '../../shared/order-status.js'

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

function getInitialPage(pageParam) {
  return /^[1-9]\d{0,5}$/.test(pageParam) ? Number(pageParam) : 1
}

export function SellerOrdersPage() {
  const loggedinUser = userService.getLoggedinUser()
  const orders = useSelector((state) => state.orderModule.orders)
  const counts = useSelector((state) => state.orderModule.counts)
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedStatus = getInitialTab(searchParams.get('tab'))
  const selectedPage = getInitialPage(searchParams.get('page'))
  const loadKey = `${loggedinUser.id}/${selectedStatus}/${selectedPage}`
  const [loadedKey, setLoadedKey] = useState('')
  const [paging, setPaging] = useState({ page: 1, pageCount: 1 })
  const isLoading = loadedKey !== loadKey
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let isCancelled = false

    loadOrders(
      { sellerId: loggedinUser.id, status: selectedStatus, page: selectedPage },
      () => !isCancelled,
    )
      .then(({ page = 1, pageCount = 1 }) => {
        if (isCancelled) return
        setPaging({ page, pageCount })
        setErrorMsg('')
      })
      .catch(() => {
        if (!isCancelled) setErrorMsg('Could not load your orders. Please try again.')
      })
      .finally(() => {
        if (!isCancelled) setLoadedKey(loadKey)
      })

    return () => {
      isCancelled = true
    }
  }, [loggedinUser.id, selectedStatus, selectedPage, loadKey])

  async function onUpdateOrderStatus(orderId, status) {
    const updatedOrder = await updateOrderStatus(orderId, status)
    const nextTab = ACTIVE_ORDER_STATUSES.includes(updatedOrder.status)
      ? 'ACTIVE'
      : updatedOrder.status
    if (nextTab !== selectedStatus) selectTab(nextTab)
  }

  const sellerOrders = orders.filter((order) => order.seller?.id === loggedinUser.id)
  const sortedOrders = [...sellerOrders].sort(
    (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
  )
  const visibleOrders = sortedOrders.filter((order) => isOrderInStatus(order, selectedStatus))
  const selectedTab = STATUS_TABS.find((tab) => tab.status === selectedStatus)

  function selectTab(status) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('tab', status.toLowerCase())
      next.delete('page')
      return next
    })
  }

  function onChangePage(page) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (page === 1) next.delete('page')
      else next.set('page', page)
      return next
    })
    window.scrollTo({ top: 0 })
  }

  function getOrdersCount(status) {
    const statusCounts = counts || getOrderCounts(sellerOrders)
    if (status !== 'ACTIVE') return statusCounts[status]
    return ACTIVE_ORDER_STATUSES.reduce((sum, active) => sum + statusCounts[active], 0)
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

      {!isLoading && !errorMsg && (
        <Pagination
          page={paging.page}
          pageCount={paging.pageCount}
          onChangePage={onChangePage}
          isCompact
        />
      )}
    </section>
  )
}
