// Not in Figma: when the tabs don't fit, the tab list scrolls sideways in its
// own space, fades where tabs are cut off, and keeps the selected tab in view.
// Pure maths here so it can be checked on every input; tabs.tsx does the DOM.

/** Width of the fade at a cut edge, in px. Not in Figma. */
const FADE_PX = 24

/** Sub-pixel scroll positions on high-density screens count as the edge. */
const EDGE_SLACK_PX = 1

interface Edges {
  /** Tabs are hidden before the start, so the start fades. */
  start: boolean
  /** Tabs are hidden past the end, so the end fades. */
  end: boolean
}

function cutEdges(scrollLeft: number, clientWidth: number, scrollWidth: number): Edges {
  return {
    start: scrollLeft > EDGE_SLACK_PX,
    end: scrollLeft + clientWidth < scrollWidth - EDGE_SLACK_PX,
  }
}

/** The mask for the scroll area: a fade on each cut edge, none when all fits. */
function fadeMask({ start, end }: Edges, fade = FADE_PX): string | undefined {
  if (!start && !end) return undefined
  const from = start ? `transparent, black ${fade}px` : 'black'
  const to = end ? `black calc(100% - ${fade}px), transparent` : 'black'
  return `linear-gradient(to right, ${from}, ${to})`
}

/**
 * Where to scroll so the tab from `tabStart` to `tabEnd` (in scroll content
 * px) is fully visible and clear of the fades. Doesn't move when it already
 * is; a tab wider than the area shows its start.
 */
function revealScroll(
  tabStart: number,
  tabEnd: number,
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
  margin = FADE_PX,
): number {
  const max = Math.max(0, scrollWidth - clientWidth)
  const clamp = (value: number): number => Math.min(max, Math.max(0, value))
  if (tabStart - margin < scrollLeft) return clamp(tabStart - margin)
  if (tabEnd + margin > scrollLeft + clientWidth) {
    // Too wide to show with both margins: show its start.
    if (tabEnd - tabStart + 2 * margin > clientWidth) return clamp(tabStart - margin)
    return clamp(tabEnd + margin - clientWidth)
  }
  return clamp(scrollLeft)
}

export { cutEdges, FADE_PX, fadeMask, revealScroll }
export type { Edges }
