import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationsPanel } from './NotificationsPanel'
import { notificationService } from '../services/notification.service'
import { store } from '../store/store'
import { SET_NOTIFICATIONS } from '../store/notification.reducer'
import { LOGOUT, SET_USER } from '../store/user.reducer'

const buyer = { id: 'buyer-1', fullname: 'Maya Cohen', imgUrl: '' }
const notifications = [
  {
    id: 'n1',
    type: 'ORDER_DELIVERED',
    orderId: 'order-1',
    gigTitle: 'I will design your logo',
    actor: { id: 'seller-1', fullname: 'Dana Levi', imgUrl: null },
    createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    isRead: false,
  },
  {
    id: 'n2',
    type: 'ORDER_STARTED',
    orderId: 'order-1',
    gigTitle: 'I will design your logo',
    actor: { id: 'seller-1', fullname: 'Dana Levi', imgUrl: null },
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    isRead: true,
  },
]

function renderPanel(onClose = vi.fn()) {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<NotificationsPanel onClose={onClose} />} />
          <Route path="/orders/:id" element={<p>Order page</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
  return onClose
}

describe('NotificationsPanel', () => {
  beforeEach(() => {
    store.dispatch({ type: SET_USER, user: buyer })
    store.dispatch({ type: SET_NOTIFICATIONS, notifications: [], unreadCount: 0 })
    vi.spyOn(notificationService, 'query').mockResolvedValue({ notifications, unreadCount: 1 })
    vi.spyOn(notificationService, 'markAllRead').mockResolvedValue({ unreadCount: 0 })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    store.dispatch({ type: LOGOUT })
  })

  it('lists the notifications with their text', async () => {
    renderPanel()

    expect(await screen.findByText('Dana Levi delivered your order')).toBeInTheDocument()
    expect(screen.getByText('Dana Levi started working on your order')).toBeInTheDocument()
    expect(screen.getByText('5 minutes ago')).toBeInTheDocument()
    // Only the one that was new when the panel opened has the dot
    expect(screen.getAllByText('New')).toHaveLength(1)
  })

  it('goes to the order on click', async () => {
    const onClose = renderPanel()

    await userEvent.click(await screen.findByText('Dana Levi delivered your order'))

    expect(await screen.findByText('Order page')).toBeInTheDocument()
    expect(onClose).toHaveBeenCalled()
  })

  it('marks all as read when opened', async () => {
    renderPanel()

    await waitFor(() => expect(notificationService.markAllRead).toHaveBeenCalledTimes(1))
    expect(store.getState().notificationModule.unreadCount).toBe(0)
  })

  it('says when there are no notifications yet', async () => {
    notificationService.query.mockResolvedValue({ notifications: [], unreadCount: 0 })
    renderPanel()

    expect(await screen.findByText('No notifications yet')).toBeInTheDocument()
    expect(notificationService.markAllRead).not.toHaveBeenCalled()
  })
})

describe('notificationService.formatTimeAgo', () => {
  it('says how long ago, like fiverr.com', () => {
    const now = Date.parse('2026-12-18T12:00:00Z')
    expect(notificationService.formatTimeAgo('2026-12-18T11:59:30Z', now)).toBe('just now')
    expect(notificationService.formatTimeAgo('2026-12-18T09:00:00Z', now)).toBe('3 hours ago')
    expect(notificationService.formatTimeAgo('2026-12-17T12:00:00Z', now)).toBe('yesterday')
  })
})
