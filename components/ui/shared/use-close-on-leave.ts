'use client'

import { useCallback, useEffect, useRef, type PointerEvent } from 'react'

/**
 * Closes a popover once the mouse has been off it, and off its trigger, for
 * `delay` ms. Spread the returned handlers on both: moving from one to the
 * other cancels the close, so the gap between them is safe to cross. Only a
 * mouse counts; touch and the keyboard close it the usual ways.
 */
function useCloseOnLeave(open: boolean, close: () => void, delay: number) {
  const timer = useRef<number | null>(null)

  const cancel = useCallback(() => {
    if (timer.current === null) return
    window.clearTimeout(timer.current)
    timer.current = null
  }, [])

  // A popover closed some other way has nothing left to close; nor has one that's gone.
  useEffect(() => {
    if (!open) cancel()
    return cancel
  }, [open, cancel])

  return {
    onPointerEnter: cancel,
    onPointerLeave: (event: PointerEvent) => {
      if (!open || event.pointerType !== 'mouse') return
      cancel()
      timer.current = window.setTimeout(() => {
        timer.current = null
        close()
      }, delay)
    },
  }
}

export { useCloseOnLeave }
