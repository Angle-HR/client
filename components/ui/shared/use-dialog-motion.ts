import { useLayoutEffect, type RefObject } from 'react'

/**
 * How a dialog comes and goes. Figma draws its modals open, so the timing is
 * written on its "overlay" component (6059:73322): it fades in and grows from 97% about its centre, and leaves the same
 * way, faster. The curve is --ease-out-strong. With reduced motion it only
 * fades.
 */
const DIALOG_MOTION = {
  open: 200,
  close: 150,
  scale: 0.97,
  easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
} as const

// Set while React swaps one dialog for another in the same commit, such as
// "Discard template?" taking the place of the form it asks about. Those swap at
// once: two scrims fading across each other would flicker.
let swapping = false
let swapped = false

function still(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/**
 * Plays a dialog's entrance and exit. `root` is the full-screen layer with the
 * scrim, `panel` the dialog in it.
 *
 * Most dialogs are removed by their parent as they close, so there is nothing
 * left to fade. The removed layer is put back for the length of the exit as a
 * picture: out of reach of the pointer, the keyboard and screen readers, so
 * the page behind can be used straight away.
 */
function useDialogMotion(
  rootRef: RefObject<HTMLElement | null>,
  panelRef: RefObject<HTMLElement | null>,
  open: boolean,
): void {
  useLayoutEffect(() => {
    const root = rootRef.current
    const panel = panelRef.current
    // No Web Animations (jsdom, very old browsers): it comes and goes at once.
    if (!open || !root || !panel || typeof root.animate !== 'function') return

    if (swapping) {
      swapped = true
    } else {
      const timing = { duration: DIALOG_MOTION.open, easing: DIALOG_MOTION.easing }
      root.animate({ opacity: [0, 1] }, timing)
      if (!still()) panel.animate({ scale: [DIALOG_MOTION.scale, 1] }, timing)
    }

    return () => {
      // Closed while it was still opening, it leaves from where it had got to.
      const { opacity } = getComputedStyle(root)
      const { scale } = getComputedStyle(panel)
      const parent = root.parentNode
      const scrolled = [...root.querySelectorAll('*')]
        .filter((el) => el.scrollTop > 0)
        .map((el) => [el, el.scrollTop] as const)
      swapping = true

      // Once React has finished: is it gone, and has another taken its place?
      queueMicrotask(() => {
        const replaced = swapped
        swapping = false
        swapped = false
        if (replaced || root.isConnected || !parent?.isConnected) return

        root.dataset.leaving = ''
        root.inert = true
        root.style.pointerEvents = 'none'
        for (const el of root.querySelectorAll('[role="dialog"]')) {
          el.removeAttribute('role')
          el.removeAttribute('aria-modal')
        }
        parent.appendChild(root)
        for (const [el, top] of scrolled) el.scrollTop = top

        const timing = {
          duration: DIALOG_MOTION.close,
          easing: DIALOG_MOTION.easing,
          fill: 'forwards',
        } as const
        if (!still()) {
          const from = scale === 'none' ? 1 : Number(scale)
          panel.animate({ scale: [from, DIALOG_MOTION.scale] }, timing)
        }
        const fade = root.animate({ opacity: [Number(opacity), 0] }, timing)
        fade.onfinish = () => root.remove()
        // In case it never finishes (tab hidden).
        window.setTimeout(() => root.remove(), DIALOG_MOTION.close + 100)
      })
    }
  }, [open, rootRef, panelRef])
}

export { DIALOG_MOTION, useDialogMotion }
