import { useCallback, useEffect, useRef } from 'react'

/** Something ticked or unticked in a menu. */
interface MenuChange<T> {
  item: T
  on: boolean
}

type Report<T> = (changes: MenuChange<T>[]) => void

/** The changes of one opening of a menu, reported once it has closed and its saves are in. */
function menuBatch<T extends { id: string }>(owner: string, startsClosed = false) {
  const changes = new Map<string, MenuChange<T>>()
  let saving = 0
  let closed = startsClosed
  let report: Report<T> | null = null

  function settle(): void {
    if (!closed || saving > 0 || changes.size === 0) return
    const all = [...changes.values()]
    changes.clear()
    report?.(all)
  }

  return {
    owner,
    close(): void {
      closed = true
      settle()
    },
    note(item: T, on: boolean, how: Report<T>, saved?: Promise<unknown>): void {
      report = how
      const add = (): void => {
        const earlier = changes.get(item.id)
        if (earlier && earlier.on !== on) changes.delete(item.id)
        else changes.set(item.id, { item, on })
      }
      if (!saved) {
        add()
        settle()
        return
      }
      saving += 1
      // A failed save is the caller's to say; here it only stops counting.
      void saved
        .then(add, () => {})
        .then(() => {
          saving -= 1
          settle()
        })
    },
  }
}

/**
 * One report of everything ticked and unticked in a menu that stays open, once
 * it closes and its saves are in. A notification for each tick covered the list
 * being ticked (the user's call, 30 Dec; not in Figma), and the ticks already
 * show what changed.
 *
 * Something ticked and unticked again is no change, so it isn't reported, and
 * nor is a save that failed. With the menu shut (a tag's own ✕) it reports at
 * once. `owner` is whose menu it is: changes to one candidate are reported
 * before the next one's start.
 */
function useMenuChanges<T extends { id: string }>(
  open: boolean,
  owner: string,
  report: Report<T>,
): (item: T, on: boolean, saved?: Promise<unknown>) => void {
  const current = useRef<ReturnType<typeof menuBatch<T>> | null>(null)

  useEffect(() => {
    if (!open) return
    const batch = menuBatch<T>(owner)
    current.current = batch
    return () => {
      current.current = null
      batch.close()
    }
  }, [open, owner])

  return useCallback(
    (item, on, saved) => {
      const batch = current.current?.owner === owner ? current.current : menuBatch<T>(owner, true)
      batch.note(item, on, report, saved)
    },
    [owner, report],
  )
}

export { useMenuChanges }
export type { MenuChange }
