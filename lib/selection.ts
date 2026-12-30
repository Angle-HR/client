/** The last click on a list, which the next Shift-click runs from. */
interface SelectionAnchor {
  id: string
  /** Whether that click ticked the item or unticked it. The run does the same. */
  ticks: boolean
  /** The run last made from here, and what was ticked before it. */
  run: ReadonlyArray<string>
  before: ReadonlySet<string>
}

interface Selection {
  selected: Set<string>
  anchor: SelectionAnchor
}

/**
 * Ticking rows or cards, with Shift for a run of them, as in macOS.
 *
 * `order` is every item in the order it is on screen. A click toggles the
 * target alone and is where the next run starts. A Shift-click gives everything
 * from there to the target what that click gave: ticked, or unticked. Another
 * Shift-click moves the end of the run, so it can shrink as well as grow, and
 * what the run leaves goes back to how it was.
 *
 * A Shift-click toggles the target alone when there is nowhere to run from
 * (no click yet, or its item has gone or changed since), when an unticking run
 * would end on something already unticked (that click means to tick it), and
 * when the run would change nothing.
 */
function nextSelection(
  order: ReadonlyArray<string>,
  current: ReadonlySet<string>,
  anchor: SelectionAnchor | null,
  target: string,
  range: boolean,
): Selection {
  const run = range ? runTo(order, current, anchor, target) : null
  if (run) return run
  const selected = new Set(current)
  const ticks = !selected.has(target)
  if (ticks) selected.add(target)
  else selected.delete(target)
  return { selected, anchor: { id: target, ticks, run: [target], before: selected } }
}

function runTo(
  order: ReadonlyArray<string>,
  current: ReadonlySet<string>,
  anchor: SelectionAnchor | null,
  target: string,
): Selection | null {
  if (!anchor || current.has(anchor.id) !== anchor.ticks) return null
  const from = order.indexOf(anchor.id)
  const to = order.indexOf(target)
  if (from === -1 || to === -1) return null
  if (!anchor.ticks && !current.has(target) && !anchor.run.includes(target)) return null

  const selected = new Set(current)
  const set = (id: string, ticked: boolean): void => {
    if (ticked) selected.add(id)
    else selected.delete(id)
  }
  // Only what is still as the last run left it: a job deleted since stays out.
  for (const id of anchor.run)
    if (order.includes(id) && current.has(id) === anchor.ticks) set(id, anchor.before.has(id))
  const before = new Set(selected)
  const run = order.slice(Math.min(from, to), Math.max(from, to) + 1)
  for (const id of run) set(id, anchor.ticks)

  const same = selected.size === current.size && [...selected].every((id) => current.has(id))
  return same ? null : { selected, anchor: { ...anchor, run, before } }
}

/**
 * What a click on a row or card means for the selection: Shift runs, ⌘ (Ctrl on
 * Windows) toggles that one alone, and null is a plain click, which opens it.
 */
function selectClick(event: {
  shiftKey: boolean
  metaKey: boolean
  ctrlKey: boolean
}): { range: boolean } | null {
  if (event.shiftKey) return { range: true }
  return event.metaKey || event.ctrlKey ? { range: false } : null
}

export { nextSelection, selectClick }
export type { SelectionAnchor }
