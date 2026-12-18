import { notificationService } from '../services/notification.service'
import { store } from './store'
import { MARK_NOTIFICATIONS_READ, SET_NOTIFICATIONS } from './notification.reducer'

let lastLoadRequestId = 0

// The bell's updates. A logged out user has none. Only the latest call writes to the store,
// so after a quick logout / login the old user's updates can't come back.
export async function loadNotifications() {
  const requestId = ++lastLoadRequestId
  const user = store.getState().userModule.user
  const { notifications, unreadCount } = user
    ? await notificationService.query()
    : { notifications: [], unreadCount: 0 }
  if (requestId === lastLoadRequestId) {
    store.dispatch({ type: SET_NOTIFICATIONS, notifications, unreadCount })
  }
  return notifications
}

// Opening the bell: the count goes to 0 at once, and the server saves it
export async function markNotificationsRead() {
  if (!store.getState().notificationModule.unreadCount) return
  store.dispatch({ type: MARK_NOTIFICATIONS_READ })
  await notificationService.markAllRead()
}
