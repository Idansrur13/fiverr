import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeliveryCountdown } from './DeliveryCountdown'

describe('DeliveryCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T12:00:00.000Z'))
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('shows the days, hours, minutes and seconds left', () => {
    render(<DeliveryCountdown dueAt="2026-12-07T14:03:05.000Z" status="IN_PROGRESS" />)

    const values = document.querySelectorAll('.delivery-countdown dd')
    expect(Array.from(values, (value) => value.textContent)).toEqual(['02', '02', '03', '05'])
    expect(screen.getByText('Days')).toBeInTheDocument()
    expect(screen.getByText('Hours')).toBeInTheDocument()
    expect(screen.getByText('Minutes')).toBeInTheDocument()
    expect(screen.getByText('Seconds')).toBeInTheDocument()
  })

  it('counts down every second', () => {
    render(<DeliveryCountdown dueAt="2026-12-05T12:00:03.000Z" status="IN_PROGRESS" />)
    expect(screen.getByText('03')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(screen.getByText('02')).toBeInTheDocument()
  })

  it('shows Late after the due date', () => {
    vi.setSystemTime(new Date('2026-12-05T12:00:02.000Z'))
    render(<DeliveryCountdown dueAt="2026-12-05T12:00:00.000Z" status="IN_PROGRESS" />)

    expect(screen.getByRole('timer')).toHaveTextContent('Late')
    expect(screen.getByRole('timer')).toHaveTextContent('2s overdue')
    expect(screen.getByRole('timer')).toHaveAttribute('aria-live', 'off')
  })

  it('clears the interval when unmounted', () => {
    const { unmount } = render(
      <DeliveryCountdown dueAt="2026-12-05T12:00:03.000Z" status="IN_PROGRESS" />,
    )
    expect(vi.getTimerCount()).toBe(1)

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })
})
