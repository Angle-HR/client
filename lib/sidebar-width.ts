/** The open sidebar's width: Figma's 220px, or as wide as its edge was dragged. */
const SIDEBAR_WIDTH = { rail: 49, min: 220, max: 320 } as const

const SIDEBAR_WIDTH_KEY = 'openhr.sidebar-width'
const SIDEBAR_WIDTH_VAR = '--sidebar-width'

function clampSidebarWidth(width: number): number {
  return Math.round(Math.min(SIDEBAR_WIDTH.max, Math.max(SIDEBAR_WIDTH.min, width)))
}

const listeners = new Set<() => void>()

/** For useSyncExternalStore: the width on the page now. */
function readSidebarWidth(): number {
  const set = parseFloat(document.documentElement.style.getPropertyValue(SIDEBAR_WIDTH_VAR))
  return Number.isFinite(set) ? clampSidebarWidth(set) : SIDEBAR_WIDTH.min
}

function subscribeSidebarWidth(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Sets the width and remembers it in this browser. */
function saveSidebarWidth(width: number): void {
  const next = clampSidebarWidth(width)
  document.documentElement.style.setProperty(SIDEBAR_WIDTH_VAR, `${next}px`)
  try {
    window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(next))
  } catch {
    // Not persisted; the width still applies for this page view.
  }
  for (const listener of listeners) listener()
}

/**
 * Runs inline in <head> before first paint, so the page doesn't start at 220px
 * and then move. Keep it self-contained and in step with the helpers above.
 */
const SIDEBAR_WIDTH_INIT_SCRIPT = `try{var w=+localStorage.getItem('${SIDEBAR_WIDTH_KEY}');if(w>=${SIDEBAR_WIDTH.min}&&w<=${SIDEBAR_WIDTH.max})document.documentElement.style.setProperty('${SIDEBAR_WIDTH_VAR}',w+'px')}catch(e){}`

export {
  SIDEBAR_WIDTH,
  SIDEBAR_WIDTH_INIT_SCRIPT,
  SIDEBAR_WIDTH_KEY,
  SIDEBAR_WIDTH_VAR,
  clampSidebarWidth,
  readSidebarWidth,
  saveSidebarWidth,
  subscribeSidebarWidth,
}
