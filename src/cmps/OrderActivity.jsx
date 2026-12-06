import {
  CheckCircle,
  Clock3,
  FileText,
  PackageCheck,
  RotateCcw,
  ShoppingBag,
  XCircle,
} from 'lucide-react'

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const EVENT_ICONS = {
  placed: ShoppingBag,
  started: Clock3,
  delivery: PackageCheck,
  completed: CheckCircle,
  cancelled: XCircle,
  requirements: FileText,
  revision: RotateCcw,
}

function getTimestamp(value) {
  if (
    (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date)) ||
    value === ''
  ) {
    return null
  }
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? null : timestamp
}

function getEventDate(value) {
  const timestamp = getTimestamp(value)
  return timestamp == null ? null : new Date(timestamp)
}

function getAttachmentsText(attachments) {
  if (!Array.isArray(attachments)) return ''
  return attachments
    .map((attachment) =>
      typeof attachment === 'string' ? attachment : attachment?.name || attachment?.filename,
    )
    .filter(Boolean)
    .join(', ')
}

function getRequirementsDetail(requirements) {
  if (typeof requirements === 'string') return requirements
  if (!requirements || typeof requirements !== 'object') return ''
  if (requirements.message || requirements.text || requirements.description) {
    return requirements.message || requirements.text || requirements.description
  }

  const answers = requirements.answers || requirements.responses
  if (Array.isArray(answers)) {
    return answers
      .map((item) => {
        const label = item.question || item.label || item.name
        const answer = item.answer ?? item.value ?? item.response
        return [label, answer].filter(Boolean).join(': ')
      })
      .filter(Boolean)
      .join(' · ')
  }

  const metadataKeys = new Set(['submittedAt', 'createdAt', 'updatedAt', 'status'])
  return Object.entries(requirements)
    .filter(([key, value]) => !metadataKeys.has(key) && value != null)
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
    .join(' · ')
}

function getActivityEvents(order) {
  const events = []
  const addEvent = (type, title, dateValue, detail = '') => {
    const date = getEventDate(dateValue)
    if (date) events.push({ type, title, date, detail, timestamp: date.getTime() })
  }
  const currentStatusDate = order.updatedAt

  addEvent('placed', 'Order placed', order.createdAt)
  addEvent(
    'started',
    'Order started',
    order.startedAt || order.inProgressAt || (order.status === 'IN_PROGRESS' && currentStatusDate),
  )
  addEvent(
    'delivery',
    'Delivery submitted',
    order.deliveredAt || (order.status === 'DELIVERED' && currentStatusDate),
  )
  addEvent(
    'completed',
    'Order completed',
    order.completedAt || (order.status === 'COMPLETED' && currentStatusDate),
  )
  addEvent(
    'cancelled',
    'Order cancelled',
    order.cancelledAt || (order.status === 'CANCELLED' && currentStatusDate),
  )
  addEvent(
    'revision',
    'Revision requested',
    order.revisionRequestedAt,
    order.revisionMessage || '',
  )

  const statusEvents = Array.isArray(order.statusHistory) ? order.statusHistory : []
  for (const event of statusEvents) {
    const status = String(event.status || event.type || '')
      .toUpperCase()
      .replace(/^ORDER_/, '')
    const date = event.createdAt || event.timestamp || event.date
    if (status === 'IN_PROGRESS' || status === 'STARTED') {
      addEvent('started', 'Order started', date)
    } else if (status === 'DELIVERED') {
      addEvent('delivery', 'Delivery submitted', date)
    } else if (status === 'COMPLETED') {
      addEvent('completed', 'Order completed', date)
    } else if (status === 'CANCELLED') {
      addEvent('cancelled', 'Order cancelled', date)
    }
  }

  const deliveries = Array.isArray(order.deliveries) ? order.deliveries : []
  for (const delivery of deliveries) {
    const revisionDate =
      delivery.revisionRequestedAt ||
      delivery.revisionRequested?.createdAt ||
      (delivery.revisionRequested ? delivery.updatedAt : null)
    if (revisionDate) {
      addEvent(
        'revision',
        'Revision requested',
        revisionDate,
        delivery.revisionRequested?.message || delivery.revisionMessage || '',
      )
    }

    const submittedAt =
      delivery.submittedAt || delivery.deliveredAt || delivery.createdAt || delivery.timestamp
    const message = delivery.message || delivery.text || ''
    const attachments = getAttachmentsText(delivery.files || delivery.attachments)
    const approvalDate =
      delivery.approvedAt ||
      delivery.approval?.createdAt ||
      (delivery.approved ? delivery.updatedAt : null)
    const detail = [message, attachments && `Files: ${attachments}`].filter(Boolean).join(' · ')

    if (submittedAt) addEvent('delivery', 'Delivery submitted', submittedAt, detail)
    if (approvalDate) {
      addEvent('completed', 'Delivery approved', approvalDate, delivery.approval?.message || '')
    }
  }

  const requirements = order.requirements
  const requirementsDate =
    order.requirementsSubmittedAt ||
    requirements?.sentAt ||
    requirements?.submittedAt ||
    requirements?.createdAt ||
    (typeof requirements === 'string' ? order.requirementsAt : null)
  const requirementsDetail = getRequirementsDetail(requirements)
  if (requirementsDate) {
    addEvent('requirements', 'Requirements submitted', requirementsDate, requirementsDetail)
  }

  const uniqueEvents = events.reduce((unique, event) => {
    const existing = unique.find(
      (candidate) => candidate.type === event.type && candidate.timestamp === event.timestamp,
    )
    if (existing) {
      existing.detail ||= event.detail
    } else {
      unique.push(event)
    }
    return unique
  }, [])

  return uniqueEvents.sort((first, second) => second.timestamp - first.timestamp)
}

export function OrderActivity({ order }) {
  const events = getActivityEvents(order)

  return (
    <section className="order-activity" aria-labelledby="order-activity-title">
      <h2 id="order-activity-title">Order activity</h2>
      {events.length ? (
        <ol className="order-activity-list">
          {events.map((event, index) => {
            const Icon = EVENT_ICONS[event.type] || FileText
            return (
              <li
                className="order-activity-event"
                key={`${event.type}-${event.timestamp}-${index}`}
              >
                <span className="order-activity-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div className="order-activity-content">
                  <div className="order-activity-heading">
                    <h3>{event.title}</h3>
                    <time dateTime={event.date.toISOString()}>
                      {DATE_FORMATTER.format(event.date)}
                    </time>
                  </div>
                  {event.detail && <p>{event.detail}</p>}
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="order-activity-empty">No activity yet.</p>
      )}
    </section>
  )
}
