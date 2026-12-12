import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useMediaQuery } from './useMediaQuery'

function stubMatchMedia(matches) {
  const listeners = new Set()
  const mediaQuery = {
    matches,
    addEventListener: vi.fn((type, listener) => listeners.add(listener)),
    removeEventListener: vi.fn((type, listener) => listeners.delete(listener)),
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => mediaQuery),
  )
  return {
    mediaQuery,
    change(nextMatches) {
      act(() => listeners.forEach((listener) => listener({ matches: nextMatches })))
    },
  }
}

describe('useMediaQuery', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns whether the query matches', () => {
    stubMatchMedia(true)
    const { result } = renderHook(() => useMediaQuery('(max-width: 899px)'))
    expect(result.current).toBe(true)
    expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 899px)')
  })

  it('updates when the screen crosses the query', () => {
    const { change } = stubMatchMedia(false)
    const { result } = renderHook(() => useMediaQuery('(max-width: 899px)'))
    expect(result.current).toBe(false)

    change(true)
    expect(result.current).toBe(true)

    change(false)
    expect(result.current).toBe(false)
  })

  it('removes the listener on unmount', () => {
    const { mediaQuery } = stubMatchMedia(false)
    const { unmount } = renderHook(() => useMediaQuery('(max-width: 899px)'))
    const [, listener] = mediaQuery.addEventListener.mock.calls[0]

    unmount()

    expect(mediaQuery.removeEventListener).toHaveBeenCalledWith('change', listener)
  })

  it('returns false when matchMedia is not available', () => {
    vi.stubGlobal('matchMedia', undefined)
    const { result } = renderHook(() => useMediaQuery('(max-width: 899px)'))
    expect(result.current).toBe(false)
  })
})
