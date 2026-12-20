/**
 * Which job menu a tab shows, for the user's A/B comparison (20 Dec):
 *
 * - `a`: Figma's menu (7964:213402): 24px rows, the statuses listed under
 *   "Change status".
 * - `b`: built like the Filter menu: its 32px rows and 220px width, with the
 *   statuses in a list that opens beside a "Change status" row.
 *
 * Add `?jobMenu=b` (or `a`) to the address to switch. The choice is kept for
 * that tab only (sessionStorage), so two tabs can show A and B side by side.
 * Nothing is recorded: a split across real users would need analytics first.
 */

type JobMenuVariant = 'a' | 'b'

const PARAM = 'jobMenu'
const KEY = 'openhr:job-menu'

function isVariant(value: string | null): value is JobMenuVariant {
  return value === 'a' || value === 'b'
}

/** The tab's variant: the address's `?jobMenu=`, else the tab's last choice, else A. */
function jobMenuVariant(): JobMenuVariant {
  if (typeof window === 'undefined') return 'a'
  const asked = new URLSearchParams(window.location.search).get(PARAM)
  try {
    if (isVariant(asked)) {
      window.sessionStorage.setItem(KEY, asked)
      return asked
    }
    const kept = window.sessionStorage.getItem(KEY)
    return isVariant(kept) ? kept : 'a'
  } catch {
    // Storage can be blocked; the address still works.
    return isVariant(asked) ? asked : 'a'
  }
}

export { jobMenuVariant }
export type { JobMenuVariant }
