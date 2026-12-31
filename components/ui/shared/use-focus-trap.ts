import { useEffect, useRef, useState, type RefObject } from 'react'

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

function focused(): HTMLElement | null {
  return typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)
}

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
  // Read while rendering: by the time the effect runs, a field in the dialog
  // with `autoFocus` already has it.
  const [opener, setOpener] = useState(() => (active ? focused() : null))
  const [wasActive, setWasActive] = useState(active)
  if (active !== wasActive) {
    setWasActive(active)
    if (active) setOpener(focused())
  }

  // The `autoFocus` field, kept for development, where React runs the effect twice.
  const field = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!active) return
    const inside = Boolean(ref.current?.contains(document.activeElement))
    const previouslyFocused = inside ? opener : focused()
    if (inside) field.current = focused()
    const kept = ref.current?.contains(field.current) ? field.current : null
    const start = initialFocus?.() ?? kept ?? ref.current
    start?.focus({ preventScroll: true })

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
    // initialFocus and the opener are read once, when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ref])
}

export { useFocusTrap }
