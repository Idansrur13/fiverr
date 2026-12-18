import { httpService } from './http.service'

// The logged in user's order updates in the header bell (#156)
export const notificationService = {
  query,
  markAllRead,
  getText,
  formatTimeAgo,
}

// { notifications, unreadCount }: the latest 20, the newest first
function query() {
  return httpService.get('notifications')
}

function markAllRead() {
  return httpService.post('notifications/read')
}

const TEXT_BY_TYPE = {
  ORDER_CREATED: 'placed an order',
  ORDER_STARTED: 'started working on your order',
  ORDER_DELIVERED: 'delivered your order',
  ORDER_COMPLETED: 'completed the order',
  ORDER_CANCELLED: 'cancelled the order',
}

// "Dana delivered your order", like fiverr.com
function getText(notification) {
  const name = notification.actor?.fullname || 'Someone'
  return `${name} ${TEXT_BY_TYPE[notification.type] || 'updated the order'}`
}

const RELATIVE_UNITS = [
  ['year', 365 * 24 * 60 * 60],
  ['month', 30 * 24 * 60 * 60],
  ['week', 7 * 24 * 60 * 60],
  ['day', 24 * 60 * 60],
  ['hour', 60 * 60],
  ['minute', 60],
]

const relativeTimeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

// "5 minutes ago", "yesterday"
function formatTimeAgo(date, now = Date.now()) {
  const seconds = Math.round((new Date(date).getTime() - now) / 1000)
  for (const [unit, unitSeconds] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= unitSeconds) {
      return relativeTimeFormat.format(Math.round(seconds / unitSeconds), unit)
    }
  }
  return 'just now'
}
