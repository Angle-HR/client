/**
 * The real API's rule for changing a job: the write must carry, in If-Match, the
 * revision it was based on. Without one it answers 428, and with an old one 409,
 * so a stale form can't overwrite a newer save (Angle-HR/server,
 * internal/hiring/hiringhttp/scope.go). The mock follows it so that a page
 * sending an old revision fails here too, not first on staging.
 */
const JOB_WRITES = [
  ['PATCH', /^\/jobs\/([^/]+)$/],
  ['DELETE', /^\/jobs\/([^/]+)$/],
  [
    'PUT',
    /^\/jobs\/([^/]+)\/(?:details|application-form|members|markets|disqualification-rules|compliance\/[^/]+)$/,
  ],
  ['POST', /^\/jobs\/([^/]+)\/(?:publish|pause|resume|close|reopen|archive|to-draft|withdraw)$/],
]

/** The `{ status, code, message, details }` to refuse a job write with, or null to let it through. */
export function refuseJobWrite(method, path, ifMatch, jobs) {
  const id = JOB_WRITES.flatMap(([verb, pattern]) =>
    verb === method ? (pattern.exec(path)?.[1] ?? []) : [],
  )[0]
  if (!id) return null

  const sent = String(ifMatch ?? '')
    .trim()
    .replace(/^W\//, '')
    .replaceAll('"', '')
  if (!sent) {
    return {
      status: 428,
      code: 'PRECONDITION_REQUIRED',
      message: 'send the job revision you loaded in the If-Match header',
    }
  }
  if (!/^\d+$/.test(sent) || Number(sent) < 1) {
    return { status: 400, code: 'VALIDATION_ERROR', message: 'If-Match must be the job revision' }
  }

  // A job that isn't there gets the route's own 404.
  const job = jobs.find((item) => item.id === decodeURIComponent(id))
  if (!job || job.revision === Number(sent)) return null
  return {
    status: 409,
    code: 'CONFLICT',
    message: 'this job was changed by someone else; reload it and try again',
    details: { current_revision: job.revision },
  }
}
