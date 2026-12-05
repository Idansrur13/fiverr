import { useEffect, useState } from 'react'

const TERMINAL_STATUSES = new Set(['DELIVERED', 'COMPLETED', 'CANCELLED'])

function getTimeParts(milliseconds) {
  const totalSeconds = Math.floor(Math.abs(milliseconds) / 1000)
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  }
}

function formatLateDuration(milliseconds) {
  const { days, hours, minutes, seconds } = getTimeParts(milliseconds)
  const parts = []
  if (days) parts.push(`${days}d`)
  if (hours || days) parts.push(`${hours}h`)
  if (minutes || hours || days) parts.push(`${minutes}m`)
  parts.push(`${seconds}s`)
  return parts.join(' ')
}

export function DeliveryCountdown({ dueAt, status, hasDelivery = false }) {
  const dueTimestamp = dueAt == null ? NaN : new Date(dueAt).getTime()
  const isHidden = !Number.isFinite(dueTimestamp) || TERMINAL_STATUSES.has(status) || hasDelivery
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (isHidden) return undefined

    const intervalId = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(intervalId)
  }, [isHidden])

  if (isHidden) return null

  const remaining = dueTimestamp - now
  const isLate = remaining < 0
  const { days, hours, minutes, seconds } = getTimeParts(remaining)

  if (isLate) {
    return (
      <p className="delivery-countdown is-late" role="status" aria-live="polite">
        <strong>Late</strong>
        <span>{formatLateDuration(-remaining)} overdue</span>
      </p>
    )
  }

  return (
    <div className="delivery-countdown" role="timer" aria-live="off">
      <p>Delivery countdown</p>
      <dl>
        {[
          ['Days', days],
          ['Hours', hours],
          ['Minutes', minutes],
          ['Seconds', seconds],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{String(value).padStart(2, '0')}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
