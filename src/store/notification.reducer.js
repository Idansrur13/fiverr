export const SET_NOTIFICATIONS = 'SET_NOTIFICATIONS'
export const MARK_NOTIFICATIONS_READ = 'MARK_NOTIFICATIONS_READ'

const initialState = {
  // The latest order updates of the logged in user, the newest first (#156)
  notifications: [],
  unreadCount: 0,
}

export function notificationReducer(state = initialState, action = {}) {
  switch (action.type) {
    case SET_NOTIFICATIONS:
      return { ...state, notifications: action.notifications, unreadCount: action.unreadCount }
    case MARK_NOTIFICATIONS_READ:
      return {
        ...state,
        notifications: state.notifications.map((notification) => ({
          ...notification,
          isRead: true,
        })),
        unreadCount: 0,
      }
    default:
      return state
  }
}
