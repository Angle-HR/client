import type { Job, JobStatus } from './types'

/** A cached list of jobs with some jobs' fields changed. A list with nothing to change is returned as it is. */
function changeJobs(list: Job[], changes: ReadonlyMap<string, Partial<Job>>): Job[] {
  if (!list.some((job) => changes.has(job.id))) return list
  return list.map((job) => {
    const change = changes.get(job.id)
    return change ? { ...job, ...change } : job
  })
}

/** Status counts after jobs moved: one fewer in each one's old status, one more in its new one. */
function shiftJobCounts(
  counts: Record<JobStatus, number>,
  moves: ReadonlyArray<readonly [from: JobStatus, to: JobStatus]>,
): Record<JobStatus, number> {
  const next = { ...counts }
  for (const [from, to] of moves) {
    if (from === to) continue
    next[from] = Math.max((next[from] ?? 0) - 1, 0)
    next[to] = (next[to] ?? 0) + 1
  }
  return next
}

export { changeJobs, shiftJobCounts }
