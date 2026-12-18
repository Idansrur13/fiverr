import { describe, expect, it } from 'vitest'
import {
  MARK_NOTIFICATIONS_READ,
  notificationReducer,
  SET_NOTIFICATIONS,
} from './notification.reducer'

const notifications = [
  { id: 'n1', type: 'ORDER_DELIVERED', orderId: 'o1', isRead: false },
  { id: 'n2', type: 'ORDER_STARTED', orderId: 'o1', isRead: true },
]

describe('notificationReducer', () => {
  it('sets the notifications and the unread count', () => {
    const state = notificationReducer(undefined, {
      type: SET_NOTIFICATIONS,
      notifications,
      unreadCount: 1,
    })

    expect(state.notifications).toEqual(notifications)
    expect(state.unreadCount).toBe(1)
  })

  it('marks them all as read', () => {
    const state = notificationReducer(
      { notifications, unreadCount: 1 },
      { type: MARK_NOTIFICATIONS_READ },
    )

    expect(state.unreadCount).toBe(0)
    expect(state.notifications.every(({ isRead }) => isRead)).toBe(true)
  })
})
