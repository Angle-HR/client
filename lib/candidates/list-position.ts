/**
 * How far down the Candidates page was scrolled, and how many people it had
 * loaded, when someone was opened from it. Kept for this browser tab's visit,
 * for the same view only.
 */
interface ListPosition {
  /** The view's query (viewQuery). */
  query: string
  top: number
  rows: number
}

const KEY = 'openhr.candidates-position'

function readListPosition(query: string): ListPosition | null {
  try {
    const kept = JSON.parse(
      window.sessionStorage.getItem(KEY) ?? 'null',
    ) as Partial<ListPosition> | null
    if (kept?.query !== query || typeof kept.top !== 'number' || typeof kept.rows !== 'number')
      return null
    return { query, top: kept.top, rows: kept.rows }
  } catch {
    return null
  }
}

/** `null` forgets it: the page then opens at the top. */
function keepListPosition(position: ListPosition | null): void {
  try {
    if (position) window.sessionStorage.setItem(KEY, JSON.stringify(position))
    else window.sessionStorage.removeItem(KEY)
  } catch {
    // Storage is off or full: the list just opens at the top.
  }
}

export { keepListPosition, readListPosition }
export type { ListPosition }
