/**
 * Which job menu a tab shows. B is the one we agreed on (the user's call,
 * 21 Dec: "keep what we agreed on"), so every tab shows it:
 *
 * - `b` (the default): built like the Filter menu: 220px wide, 28px rows, with
 *   the statuses in a list that opens beside a "Change status" row. Not in Figma.
 * - `a`: Figma's menu (7964:213402): 24px rows, the statuses listed under
 *   "Change status". Kept for comparison only.
 *
 * Add `?jobMenu=a` (or `b`) to the address to switch. The choice is kept for
 * that tab only (sessionStorage), so two tabs can show A and B side by side.
 */

type JobMenuVariant = 'a' | 'b'

const PARAM = 'jobMenu'
const KEY = 'openhr:job-menu'

function isVariant(value: string | null): value is JobMenuVariant {
  return value === 'a' || value === 'b'
}

/** The tab's variant: the address's `?jobMenu=`, else the tab's last choice, else B. */
function jobMenuVariant(): JobMenuVariant {
  if (typeof window === 'undefined') return 'b'
  const asked = new URLSearchParams(window.location.search).get(PARAM)
  try {
    if (isVariant(asked)) {
      window.sessionStorage.setItem(KEY, asked)
      return asked
    }
    const kept = window.sessionStorage.getItem(KEY)
    return isVariant(kept) ? kept : 'b'
  } catch {
    // Storage can be blocked; the address still works.
    return isVariant(asked) ? asked : 'b'
  }
}

export { jobMenuVariant }
export type { JobMenuVariant }
