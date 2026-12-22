'use client'

import { useEffect } from 'react'

/**
 * How every tooltip comes and goes. Not in Figma, where it fades with the
 * button's hover (the user's call, 22 Dec; from the animate skill): the first
 * one waits, so crossing a toolbar doesn't set them off, then grows a little
 * out of its arrow. While one is showing, and for a moment after, the next is
 * there at once with no motion. Leaving, pressing and keyboard focus are
 * always instant: two labels never overlap, and keys never wait.
 */
const TOOLTIP_DELAY_MS = 300
/** How long after leaving the last one the next still shows at once. */
const TOOLTIP_WARM_MS = 300

/**
 * The entrance's timing. Instant is no delay and no length, never
 * `transition-none`: that would cut off the first one's entrance, which is
 * still running when the next ones become instant.
 */
const TOOLTIP_TIMING =
  'delay-300 duration-[125ms] ease-out-strong in-data-[tooltips=instant]:delay-0! in-data-[tooltips=instant]:duration-0!'

const WARM = 'instant'
/** Marks what has a tooltip, so moving between two of them is noticed. */
const TOOLTIP_TRIGGER = { 'data-has-tooltip': '' } as const

let users = 0
let current: Element | null = null
let timer: number | undefined

function onPointer(event: PointerEvent): void {
  // Touch has no hover, so no tooltip shows.
  if (event.pointerType === 'touch') return
  const target = event.type === 'pointerout' ? event.relatedTarget : event.target
  const next = target instanceof Element ? target.closest('[data-has-tooltip]') : null
  if (next === current) return
  current = next
  window.clearTimeout(timer)
  const root = document.documentElement
  const warm = root.dataset.tooltips === WARM
  if (next && !warm) {
    timer = window.setTimeout(() => {
      root.dataset.tooltips = WARM
    }, TOOLTIP_DELAY_MS)
  } else if (!next && warm) {
    timer = window.setTimeout(() => {
      delete root.dataset.tooltips
    }, TOOLTIP_WARM_MS)
  }
}

/** Notices the pointer moving between tooltips while anything that has one is on the page. */
function useTooltipGroup(enabled = true): void {
  useEffect(() => {
    if (!enabled) return
    users += 1
    if (users === 1) {
      document.addEventListener('pointerover', onPointer, true)
      document.addEventListener('pointerout', onPointer, true)
    }
    return () => {
      users -= 1
      if (users > 0) return
      document.removeEventListener('pointerover', onPointer, true)
      document.removeEventListener('pointerout', onPointer, true)
      window.clearTimeout(timer)
      current = null
      delete document.documentElement.dataset.tooltips
    }
  }, [enabled])
}

export { TOOLTIP_DELAY_MS, TOOLTIP_TIMING, TOOLTIP_TRIGGER, TOOLTIP_WARM_MS, useTooltipGroup }
