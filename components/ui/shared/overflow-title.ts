import type { PointerEvent } from 'react'

/**
 * Not in Figma: cut-off text gets a native tooltip with the full text.
 *
 * Use it as `onPointerEnter` on an element that truncates with "…"
 * (`truncate`, `truncate-cap`), or on a wrapper whose truncating children carry
 * `data-truncates`. The title is set only while something is actually cut off,
 * so text that fits doesn't get a tooltip.
 */
function showFullTextIfTruncated(event: PointerEvent<HTMLElement>) {
  const el = event.currentTarget
  const parts = [el, ...el.querySelectorAll<HTMLElement>('[data-truncates]')]
  if (parts.some((part) => part.scrollWidth > part.clientWidth)) el.title = el.textContent ?? ''
  else el.removeAttribute('title')
}

export { showFullTextIfTruncated }
