/** localStorage keys of the job previews (lib/jobs/job-preview.ts), cleared when a session ends. */
const JOB_PREVIEW_PREFIX = 'openhr:job-preview:'

/**
 * The id of the person whose company check hadn't passed when last seen, so
 * "Company Account verified" shows once when it has. Kept when a session
 * runs out, since a check can take days; cleared by signing out.
 */
const VERIFICATION_WAITING = 'openhr:verification-waiting'

export { JOB_PREVIEW_PREFIX, VERIFICATION_WAITING }
