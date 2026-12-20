/**
 * Ticking rows or cards, with Shift for a run of them.
 *
 * `order` is every item in the order it is on screen. A Shift-click with an
 * anchor (the last item clicked) on screen ticks everything from the anchor
 * to the target, both included, and keeps whatever was ticked already, as in
 * Gmail or Linear. Any other click toggles the target alone.
 */
function nextSelection(
  order: ReadonlyArray<string>,
  current: ReadonlySet<string>,
  anchor: string | null,
  target: string,
  range: boolean,
): Set<string> {
  const next = new Set(current)
  const from = anchor === null ? -1 : order.indexOf(anchor)
  const to = order.indexOf(target)
  if (range && from !== -1 && to !== -1) {
    for (const id of order.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(id)
  } else if (next.has(target)) next.delete(target)
  else next.add(target)
  return next
}

export { nextSelection }
