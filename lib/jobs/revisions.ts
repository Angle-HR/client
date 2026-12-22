/**
 * Which revision a job write should carry.
 *
 * A page loads a job at one revision, and every save moves it on. When only
 * part of a save goes through, the page still holds the revision it loaded, and
 * the server would refuse everything it sends from then on. So each write that
 * answers with a new revision is kept here as a step (3 → 4), and the next write
 * follows the steps from the revision its page holds.
 *
 * Only this app's own writes are steps, and only when the job moved on by one,
 * which is what one write does. The answer is read after the write, so a bigger
 * move has someone else's change in it. Theirs is never stepped over: a write
 * based on anything older is refused, as before.
 */
const steps = new Map<string, Map<number, number>>()

/** The revision to send for a page that holds `held`. */
function currentRevision(jobId: string, held: number): number {
  let revision = held
  // Every step goes up (`recordRevision`), so this ends.
  for (let next = steps.get(jobId)?.get(revision); next; next = steps.get(jobId)?.get(revision)) {
    revision = next
  }
  return revision
}

/** The server took a write sent on revision `from` and moved the job to `to`. */
function recordRevision(jobId: string, from: number, to: number | undefined): void {
  if (to !== from + 1) return
  const own = steps.get(jobId) ?? new Map<number, number>()
  steps.set(jobId, own.set(from, to))
}

/**
 * The server refused the revision the steps led to. Without them a job that went
 * back, as when the mock API restarts, can be saved again.
 */
function forgetRevisions(jobId: string): void {
  steps.delete(jobId)
}

export { currentRevision, forgetRevisions, recordRevision }
