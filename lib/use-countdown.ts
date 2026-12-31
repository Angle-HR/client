'use client'

import { useCallback, useEffect, useState } from 'react'

/**
 * Whole seconds left on a timer, ticking down once a second.
 *
 * It counts to an end time on the clock instead of taking one off per tick:
 * browsers slow timers in background tabs and stop them during sleep, which is
 * when people are in their email looking for the code.
 *
 * The first render shows `seconds` on the server and in the browser alike. The
 * end time is set after mount, from `read` when given (a deadline kept in
 * storage). `restart` starts it again from a new number of seconds.
 */
function useCountdown(seconds: number, read?: () => number): [number, (seconds: number) => void] {
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [now, setNow] = useState(0)

  const restart = useCallback((next: number) => {
    const at = Date.now()
    setEndsAt(at + next * 1000)
    setNow(at)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock is read after hydration
    restart(read ? read() : seconds)
    // Started once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const left = Math.max(0, Math.ceil(endsAt === null ? seconds : (endsAt - now) / 1000))

  useEffect(() => {
    if (endsAt === null || left <= 0) return
    const tick = (): void => setNow(Date.now())
    // Wake when the shown number should drop, and as soon as the tab is seen again.
    const id = window.setTimeout(tick, (endsAt - Date.now()) % 1000 || 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearTimeout(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [endsAt, now, left])

  return [left, restart]
}

/**
 * The time left as the code screens say it: "49 Secs", and from a minute up
 * "4 Mins 49 Secs". Figma draws only seconds; the minutes are the user's call
 * (31 Dec).
 */
function countdownText(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  const parts = [
    minutes > 0 ? `${minutes} ${minutes === 1 ? 'Min' : 'Mins'}` : '',
    rest > 0 || minutes === 0 ? `${rest} ${rest === 1 ? 'Sec' : 'Secs'}` : '',
  ]
  return parts.filter(Boolean).join(' ')
}

export { countdownText, useCountdown }
