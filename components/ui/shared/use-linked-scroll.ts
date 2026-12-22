'use client'

import { useEffect, type RefObject } from 'react'

/** Puts `to` at `from`'s sideways scroll. */
function syncScroll(from: HTMLElement | null, to: HTMLElement | null): void {
  if (from && to && to.scrollLeft !== from.scrollLeft) to.scrollLeft = from.scrollLeft
}

// Whatever starts a scroll on one of the pair makes it the leader.
const STARTS = ['wheel', 'touchstart', 'pointerdown', 'focusin'] as const
const TOUCHES = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const
/** A wheel that counts in lines, not pixels (Firefox with a mouse). */
const LINE_PX = 16

/**
 * Two sideways scrollers that move as one: a pinned row (a sticky row can't sit
 * inside the scroller it should stick past, so it gets its own) and the
 * content under it. Only the one being scrolled leads: if each followed the
 * other, the follower's scroll event would arrive a frame late and pull the
 * leader back to where it just was, which makes a sideways swipe crawl.
 * Whatever starts a scroll on one (wheel, touch, a press, focus) makes it the
 * leader; the content leads until then. For scrolls made in code (a drag's
 * auto-scroll), call `syncScroll(content, row)`.
 *
 * That still leaves the row a frame or more behind, since the browser scrolls
 * without waiting for scripts. Where it can, the `linked-scroll` classes
 * (globals.css) tie the row to the content's scroll instead: the row is then
 * clipped, not a scroller, so it ignores the script above, and a swipe on it is
 * passed on to the content.
 */
function useLinkedScroll(
  head: RefObject<HTMLElement | null>,
  body: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const row = head.current
    const content = body.current
    if (!row || !content) return
    let leader: 'head' | 'body' = 'body'
    const leadHead = () => {
      leader = 'head'
    }
    const leadBody = () => {
      leader = 'body'
    }
    const onHeadScroll = () => {
      if (leader === 'head') syncScroll(row, content)
    }
    const onBodyScroll = () => {
      if (leader === 'body') syncScroll(content, row)
    }
    for (const type of STARTS) {
      row.addEventListener(type, leadHead, { passive: true })
      content.addEventListener(type, leadBody, { passive: true })
    }
    const tied = () => getComputedStyle(row).overflowX === 'clip'
    const onHeadWheel = (event: WheelEvent) => {
      const across = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX
      const down = event.shiftKey ? 0 : event.deltaY
      if (Math.abs(across) <= Math.abs(down) || !tied()) return
      // Or the browser would take the swipe as Back.
      event.preventDefault()
      content.scrollLeft += event.deltaMode === 1 ? across * LINE_PX : across
    }
    let touchX: number | null = null
    const onHeadTouch = (event: TouchEvent) => {
      const x = event.touches.length === 1 ? (event.touches[0]?.clientX ?? null) : null
      if (event.type === 'touchmove' && x !== null && touchX !== null && tied())
        content.scrollLeft += touchX - x
      touchX = x
    }
    row.addEventListener('wheel', onHeadWheel, { passive: false })
    for (const type of TOUCHES) row.addEventListener(type, onHeadTouch, { passive: true })
    row.addEventListener('scroll', onHeadScroll, { passive: true })
    content.addEventListener('scroll', onBodyScroll, { passive: true })
    return () => {
      for (const type of STARTS) {
        row.removeEventListener(type, leadHead)
        content.removeEventListener(type, leadBody)
      }
      row.removeEventListener('wheel', onHeadWheel)
      for (const type of TOUCHES) row.removeEventListener(type, onHeadTouch)
      row.removeEventListener('scroll', onHeadScroll)
      content.removeEventListener('scroll', onBodyScroll)
    }
  }, [head, body])
}

export { syncScroll, useLinkedScroll }
