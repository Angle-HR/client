import type { DisqualifyReason } from './pipeline'

/**
 * Figma's reasons for disqualifying, in its groups (How the disqualification
 * flow works, 11311:254584). The user's call (30 Dec): Figma's list over the
 * server's nine. The server refuses these codes until it adds them, so
 * staging answers with an error for now.
 */
interface ReasonGroup {
  title: string
  reasons: ReadonlyArray<DisqualifyReason>
}

const DISQUALIFY_REASON_GROUPS: ReadonlyArray<ReasonGroup> = [
  {
    title: 'Not a match',
    reasons: [
      { code: 'not_qualified', label: 'Doesn’t meet required qualifications' },
      { code: 'lacks_experience', label: 'Not enough relevant experience' },
      { code: 'skills_mismatch', label: 'Skills don’t match the role' },
      { code: 'failed_assessment', label: 'Didn’t pass assessment' },
      { code: 'salary_expectations', label: 'Salary expectations don’t align' },
      { code: 'location_mismatch', label: 'Location or work arrangement doesn’t fit' },
      { code: 'not_eligible', label: 'Not eligible to work in this location' },
      { code: 'stronger_candidate', label: 'Stronger candidate selected' },
      { code: 'duplicate', label: 'Duplicate application' },
    ],
  },
  {
    title: 'Withdrew',
    reasons: [
      { code: 'accepted_other_offer', label: 'Accepted another offer' },
      { code: 'not_interested', label: 'No longer interested' },
      { code: 'unresponsive', label: 'Unresponsive' },
      { code: 'timing', label: 'Timing doesn’t work' },
    ],
  },
  {
    // Figma reads "Role closeds", which looks like a slip.
    title: 'Role closed',
    reasons: [
      { code: 'position_filled', label: 'Position filled' },
      { code: 'position_closed', label: 'Position closed or on hold' },
      { code: 'other', label: 'Other (requires a note)' },
    ],
  },
]

/**
 * Figma lists "Doesn't meet required qualifications" first, though it groups
 * it under Recently used: it goes first in Not a match here.
 */
const DISQUALIFY_REASONS: ReadonlyArray<DisqualifyReason> = DISQUALIFY_REASON_GROUPS.flatMap(
  (group) => group.reasons,
)

/**
 * The catalog, then any reason the server sends that it doesn't have, so a
 * code the server set still shows its label.
 */
function withCatalog(server: ReadonlyArray<DisqualifyReason> | undefined): DisqualifyReason[] {
  const known = new Set(DISQUALIFY_REASONS.map((reason) => reason.code))
  return [...DISQUALIFY_REASONS, ...(server ?? []).filter((reason) => !known.has(reason.code))]
}

const RECENT_KEY = 'openhr.disqualify.recent'
/** Figma's Recently used shows two. */
const RECENT_COUNT = 2

/** The reasons this browser picked last, newest first. */
function recentReasons(): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(saved)
      ? saved.filter((code): code is string => typeof code === 'string').slice(0, RECENT_COUNT)
      : []
  } catch {
    return []
  }
}

function rememberReason(code: string): void {
  try {
    const next = [code, ...recentReasons().filter((item) => item !== code)].slice(0, RECENT_COUNT)
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // Private mode: Recently used just stays empty.
  }
}

export {
  DISQUALIFY_REASONS,
  DISQUALIFY_REASON_GROUPS,
  RECENT_COUNT,
  recentReasons,
  rememberReason,
  withCatalog,
}
export type { ReasonGroup }
