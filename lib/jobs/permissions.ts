/**
 * What the signed-in person may do with jobs.
 *
 * People who work on jobs come in three tiers (Roles and permissions; the
 * team's answers of 7 Oct, Q8, map them onto the seven roles):
 *
 * - Tier 1, Founder and HR 1: act on every job, published ones included
 *   (`job.view.all` + `job.edit.published`).
 * - Tier 2, HR 2: create jobs and edit their own drafts. Can't publish, edit
 *   a published job, archive or export.
 * - Tier 3, Line manager ("limited permission"): view the jobs they're on and
 *   review their candidates. Can't create, publish or export.
 *
 * Figma: "Bulk actions and Multi-selection" (7964:212811) draws one
 * difference: "Change closing date" only for a person who may change it, and
 * only when the selection holds an open job (its dev note). Changing it edits
 * a published job, so it is Tier 1's alone. The API lists what a person may do
 * (`GET /hiring/me`) and has no permission for the closing date by itself, so
 * `job.edit.published` is the one read here. The row menus and the selection
 * toolbar both ask `canChangeClosingDate`.
 */
interface JobPermissions {
  /** Whether the selection toolbar offers "Change closing date". */
  canChangeClosingDate: boolean
}

const FULL_PERMISSIONS: JobPermissions = { canChangeClosingDate: true }

const LIMITED_PERMISSIONS: JobPermissions = { canChangeClosingDate: false }

/** The API's permission for changing a job that is already published. */
const EDIT_PUBLISHED = 'job.edit.published'

/** The tiers above, for previewing each one (`?permissions=tier2`). */
type JobTier = 'tier1' | 'tier2' | 'tier3'

const TIER_PERMISSIONS: Record<JobTier, JobPermissions> = {
  tier1: FULL_PERMISSIONS,
  tier2: LIMITED_PERMISSIONS,
  tier3: LIMITED_PERMISSIONS,
}

/** The page's flags from the permissions the API lists for this person. */
function toJobPermissions(granted: string[] | undefined): JobPermissions {
  return { canChangeClosingDate: granted?.includes(EDIT_PUBLISHED) ?? false }
}

/**
 * Previews a tier: `?permissions=tier2` or `tier3` on the jobs page (`limited`
 * too, as Tier 3). It only takes away from what the API says, so an address
 * can't offer anyone more than they have. Anything else changes nothing.
 */
function withPermissionsOverride(
  permissions: JobPermissions,
  override: string | null,
): JobPermissions {
  if (override === 'limited') return LIMITED_PERMISSIONS
  if (!override || !Object.hasOwn(TIER_PERMISSIONS, override)) return permissions
  const tier = TIER_PERMISSIONS[override as JobTier]
  return { canChangeClosingDate: permissions.canChangeClosingDate && tier.canChangeClosingDate }
}

/** Whether "Change closing date" shows for these jobs (the toolbar's selection, or a row's job). */
function canChangeClosingDate(
  permissions: JobPermissions,
  selection: { status: string }[],
): boolean {
  // Only an open job has a closing date to change.
  return permissions.canChangeClosingDate && selection.some((job) => job.status === 'open')
}

export {
  FULL_PERMISSIONS,
  LIMITED_PERMISSIONS,
  canChangeClosingDate,
  toJobPermissions,
  withPermissionsOverride,
}
export type { JobPermissions, JobTier }
