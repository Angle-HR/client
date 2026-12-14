import { act, renderHook } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useCountdown } from '../use-countdown'

function Shown({ read }: { read?: () => number }): React.ReactElement {
  const [left] = useCountdown(300, read)
  return <span>{left}</span>
}

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T09:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('ticks down once a second and stops at 0', () => {
    const { result } = renderHook(() => useCountdown(3))
    expect(result.current[0]).toBe(3)
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current[0]).toBe(2)
    // One second at a time: each tick schedules the next after it renders.
    for (let i = 0; i < 5; i++) act(() => vi.advanceTimersByTime(1000))
    expect(result.current[0]).toBe(0)
  })

  it('shows the real time left after the tab was asleep, not one tick less', () => {
    const { result } = renderHook(() => useCountdown(300))
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current[0]).toBe(299)
    // Two minutes pass with no timers running (a sleeping laptop), then the tab is seen again.
    vi.setSystemTime(Date.now() + 120_000)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(result.current[0]).toBe(179)
  })

  it('restarts from a new number of seconds', () => {
    const { result } = renderHook(() => useCountdown(0))
    expect(result.current[0]).toBe(0)
    act(() => result.current[1](60))
    expect(result.current[0]).toBe(60)
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current[0]).toBe(59)
  })

  it('reads a stored deadline after mount, and the server shows the plain number', () => {
    expect(renderToString(<Shown read={() => 42} />)).toBe('<span>300</span>')
    const { result } = renderHook(() => useCountdown(300, () => 42))
    expect(result.current[0]).toBe(42)
  })
})
