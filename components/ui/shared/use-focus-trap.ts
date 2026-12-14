import { useEffect, type RefObject } from 'react'

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * Keeps keyboard focus in a dialog while it is open: moves it in, wraps Tab and
 * Shift+Tab at the ends, and gives it back to whatever had it on close.
 *
 * Only `active` restarts it, so a parent passing new callbacks on every render
 * never pulls focus out of the field being typed in. Focus that has moved to a
 * menu or dialog outside (one drawn in a portal) is left alone.
 */
function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  /** Where focus starts. The dialog itself when this gives nothing. */
  initialFocus?: () => HTMLElement | null | undefined,
): void {
  useEffect(() => {
    if (!active) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    ;(initialFocus?.() ?? ref.current)?.focus({ preventScroll: true })

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Tab' || !ref.current?.contains(document.activeElement)) return
      const focusable = ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === ref.current)
      ) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      previouslyFocused?.focus({ preventScroll: true })
    }
    // initialFocus is read once, when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ref])
}

export { useFocusTrap }
