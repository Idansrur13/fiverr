import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { notificationService } from '../services/notification.service'
import { loadNotifications, markNotificationsRead } from '../store/notification.actions'

function getUnreadIds(notifications) {
  return new Set(notifications.filter(({ isRead }) => !isRead).map(({ id }) => id))
}

// The bell's panel (#156): opening it reloads the updates and marks them all as read. The dot
// stays on the ones that were new when it opened, so the user still sees what's new.
export function NotificationsPanel({ onClose }) {
  const notifications = useSelector((storeState) => storeState.notificationModule.notifications)
  const [unreadIds, setUnreadIds] = useState(() => getUnreadIds(notifications))
  const [hasError, setHasError] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    let isCancelled = false
    loadNotifications()
      .then((loadedNotifications) => {
        if (isCancelled) return
        setUnreadIds(getUnreadIds(loadedNotifications))
        return markNotificationsRead()
      })
      .catch(() => {
        if (!isCancelled) setHasError(true)
      })
    return () => {
      isCancelled = true
    }
  }, [])

  function openOrder(orderId) {
    onClose?.()
    navigate(`/orders/${orderId}`)
  }

  return (
    <div className="notifications-panel">
      <h2 className="header-notifications-title">Notifications</h2>
      {hasError && !notifications.length ? (
        <p className="header-notifications-empty" role="alert">
          Could not load your notifications
        </p>
      ) : notifications.length ? (
        <ul className="notifications-list">
          {notifications.map((notification) => {
            const isUnread = unreadIds.has(notification.id)
            return (
              <li key={notification.id}>
                <button
                  type="button"
                  className={`notification-item${isUnread ? ' is-unread' : ''}`}
                  onClick={() => openOrder(notification.orderId)}
                >
                  {notification.actor?.imgUrl ? (
                    <img className="notification-avatar" src={notification.actor.imgUrl} alt="" />
                  ) : (
                    <span className="notification-avatar" aria-hidden="true">
                      {notification.actor?.fullname?.charAt(0).toUpperCase() || '?'}
                    </span>
                  )}
                  <span className="notification-body">
                    <span className="notification-text">
                      {notificationService.getText(notification)}
                    </span>
                    {notification.gigTitle && (
                      <span className="notification-gig">{notification.gigTitle}</span>
                    )}
                    <time className="notification-time" dateTime={notification.createdAt}>
                      {notificationService.formatTimeAgo(notification.createdAt)}
                    </time>
                  </span>
                  {isUnread && (
                    <span className="notification-dot">
                      <span className="visually-hidden">New</span>
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="header-notifications-empty">No notifications yet</p>
      )}
    </div>
  )
}
