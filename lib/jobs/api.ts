import type {
  ApiJobBody,
  ApiJobCounts,
  ApiJobListItem,
  ApiListPerson,
  ApiPerson,
  ApiTemplate,
  JobListQuery,
} from './api-types'
import type { JobFilter, JobSort } from './filters'
import type { JobTemplate } from './templates'
import type {
  Job,
  JobEmploymentType,
  JobManager,
  JobStatus,
  JobWorkplace,
  PersonColour,
} from './types'

/**
 * Between the hiring API and the jobs screens: API rows in, the screens' types
 * out, and the screens' actions back out as the API's paths and parameters.
 *
 * Where the API has no value for something a screen shows, the comment on that
 * field says what stands in.
 */

/** Every person tint (no grey: see PersonColour). */
const COLOURS: PersonColour[] = [
  'green',
  'purple',
  'aqua',
  'orange',
  'yellow',
  'blue',
  'fuchsia',
  'red',
  'teal',
]

/** The same person always gets the same initials tint. */
function colourFor(key: string): PersonColour {
  let hash = 0
  for (const character of key) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return COLOURS[hash % COLOURS.length] ?? 'blue'
}

function toManager(person: ApiListPerson | ApiPerson): JobManager {
  const name = person.name?.trim() || 'Unknown'
  const email = 'email' in person ? person.email : undefined
  const team = 'team' in person ? person.team?.trim() || undefined : undefined
  const timezone = 'timezone' in person ? person.timezone || undefined : undefined
  return {
    id: person.user_id,
    name,
    colour: colourFor(person.user_id || name),
    email,
    team,
    timezone,
  }
}

// The API calls a live job "published"; the screens call it open.
const STATUS_FROM_API: Record<string, JobStatus> = {
  published: 'open',
  paused: 'paused',
  draft: 'draft',
  // Not live yet, and listed with the drafts until the design says otherwise.
  scheduled: 'draft',
  closed: 'closed',
  archived: 'archived',
  // The product treats a job past its closing date as closed.
  expired: 'closed',
}

const STATUS_TO_API: Record<JobStatus, string> = {
  open: 'published',
  paused: 'paused',
  draft: 'draft',
  closed: 'closed',
  archived: 'archived',
}

function toStatus(status: string | undefined): JobStatus {
  return STATUS_FROM_API[status ?? ''] ?? 'draft'
}

const EMPLOYMENT_FROM_API: Record<string, JobEmploymentType> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
  internship: 'Internship',
}

const WORKPLACE_FROM_API: Record<string, JobWorkplace> = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote: 'Remote',
}

const invert = <T extends string>(map: Record<string, T>): Record<T, string> =>
  Object.fromEntries(Object.entries(map).map(([key, value]) => [value, key])) as Record<T, string>

const EMPLOYMENT_TO_API = invert(EMPLOYMENT_FROM_API)
const WORKPLACE_TO_API = invert(WORKPLACE_FROM_API)

/** "2026-10-08T12:00:00Z" → "2026-10-08"; anything else, empty. */
const day = (timestamp: string | undefined): string => timestamp?.slice(0, 10) ?? ''

/** Names for the ids a row only carries as ids: people and departments. */
interface Lookups {
  /** user id → name */
  people?: ReadonlyMap<string, string>
  /** department id → name */
  departments?: ReadonlyMap<string, string>
  /** The signed-in person's user id. */
  me?: string
}

function toJob(row: ApiJobListItem, lookups: Lookups = {}): Job {
  const created = day(row.created_at)
  const updated = day(row.updated_at) || created
  // `created_by` is a user id; the name comes from the workspace's people.
  const creatorId = row.created_by ?? ''
  const creator = lookups.people?.get(creatorId) ?? 'Unknown'
  const createdBy = {
    id: creatorId || undefined,
    name: creator,
    colour: colourFor(creatorId || creator),
  }
  const managers = (row.managers ?? []).map(toManager)
  return {
    id: row.id ?? '',
    title: row.title?.trim() || 'Untitled job',
    department: row.department_name ?? '',
    employmentType: EMPLOYMENT_FROM_API[row.employment_type ?? ''] ?? '',
    // A row carries market codes rather than place names.
    location: row.location_mode === 'anywhere' ? 'Anywhere' : (row.markets ?? []).join(', '),
    workplace: WORKPLACE_FROM_API[row.workplace_type ?? ''] ?? '',
    status: toStatus(row.status),
    // The API lists only the team's hiring managers, and the creator can't
    // join their own job's team. So a job nobody else manages shows its
    // creator, who manages it anyway: "Assign to me" on your own job shows
    // you (the user's call, 29 Dec).
    managers: managers.length > 0 || !creatorId ? managers : [createdBy],
    createdBy,
    totalApplicants: row.applicant_count ?? 0,
    newApplicants: row.new_applicant_count ?? 0,
    // A job that has never been published is dated by when it was created.
    postedAt: day(row.published_at) || created,
    createdAt: created,
    lastModifiedAt: updated,
    // The API does not record when a job was last viewed.
    lastViewedAt: updated,
    closingDate: day(row.closing_date) || undefined,
    revision: row.revision,
  }
}

function toTemplate(row: ApiTemplate, lookups: Lookups = {}): JobTemplate {
  const creatorId = row.created_by ?? ''
  const creator = lookups.people?.get(creatorId) ?? 'Unknown'
  // A job-details template holds the job-details fields.
  const payload = (row.payload ?? {}) as ApiJobBody
  return {
    id: row.id ?? '',
    title: row.name?.trim() || 'Untitled template',
    department: lookups.departments?.get(payload.department_id ?? '') ?? '',
    employmentType: EMPLOYMENT_FROM_API[payload.employment_type ?? ''] ?? '',
    createdBy: {
      id: creatorId || undefined,
      name: creator,
      colour: colourFor(creatorId || creator),
    },
    // A personal default is the caller's own; everything else is the company's.
    visibility: row.is_default ? 'Just me' : 'Everyone',
    timesUsed: row.use_count ?? 0,
    lastUsedAt: day(row.last_used_at) || day(row.updated_at),
    pinned: row.pinned ?? false,
    ownedByMe: lookups.me !== undefined && creatorId === lookups.me,
    details: payload,
  }
}

/**
 * The single-job action that takes a job from one status to another, as the
 * path segment of `POST /jobs/{id}/{action}`; null where there is none.
 * Jobs close by themselves when their closing date passes. A draft is published
 * from its Publish step, never from here, and nothing goes back to draft.
 */
function transitionFor(from: JobStatus, to: JobStatus): string | null {
  if (from === to || from === 'draft') return null
  switch (to) {
    case 'open':
      return from === 'paused' ? 'resume' : 'reopen'
    case 'paused':
      return 'pause'
    case 'closed':
      return 'close'
    case 'archived':
      return 'archive'
    case 'draft':
      return null
  }
}

/**
 * The single-job actions `POST /jobs/bulk` can also do for many jobs at once,
 * as the bulk endpoint names them. Publishing stays one job at a time.
 */
const BULK_ACTIONS: Record<string, string> = {
  pause: 'pause',
  resume: 'resume',
  close: 'close',
  reopen: 'reopen',
  archive: 'archive',
}

/** The API's count per status as a count per status the screens know. */
function countsByStatus(counts: ApiJobCounts): Record<JobStatus, number> {
  const totals: Record<JobStatus, number> = {
    open: 0,
    paused: 0,
    draft: 0,
    closed: 0,
    archived: 0,
  }
  for (const [status, count] of Object.entries(counts.by_status ?? {})) {
    totals[toStatus(status)] += count
  }
  return totals
}

/** Query parameters for `GET /jobs`, leaving out everything unset. */
function jobListParams(query: JobListQuery): Record<string, string> {
  const params: Record<string, string | undefined> = {
    status: query.status?.length ? query.status.join(',') : undefined,
    department_id: query.departmentId,
    q: query.q?.trim() || undefined,
    created_by: query.createdBy,
    assignee: query.assignee,
    employment_type: query.employmentType,
    workplace_type: query.workplaceType,
    location_mode: query.locationMode,
    market: query.market,
    created_from: query.createdFrom,
    created_to: query.createdTo,
    sort: query.sort,
    order: query.order,
    cursor: query.cursor,
    limit: query.limit === undefined ? undefined : String(query.limit),
  }
  return Object.fromEntries(
    Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1])),
  )
}

interface ServerQueryInput {
  search: string
  filters: JobFilter[]
  sort: JobSort | null
  /** The workspace's people, to turn a chosen name into the user id the API filters by. */
  people: JobManager[]
}

/**
 * The part of the page's search, filters and sort that `GET /jobs` can apply
 * itself. It only ever narrows: the page still applies everything to what
 * comes back, so a filter the API cannot express — several values, "is not",
 * "and", applicant counts, the other sorts — simply stays local.
 */
function serverJobQuery({ search, filters, sort, people }: ServerQueryInput): JobListQuery {
  const query: JobListQuery = {}
  if (search.trim()) query.q = search.trim()

  // Two people with one name are one filter value, so the API can't be asked for either.
  const userId = (name: string) => {
    const named = people.filter((person) => person.name === name)
    return named.length === 1 ? named[0]?.id : undefined
  }

  for (const filter of filters) {
    if (filter.operator !== 'is' || filter.values.length === 0) continue
    const [only] = filter.values
    const single = filter.values.length === 1 ? only : undefined

    switch (filter.field) {
      case 'status':
        // The one filter the API takes several values for.
        query.status = filter.values.map((value) => STATUS_TO_API[value as JobStatus])
        break
      case 'employmentType':
        if (single && EMPLOYMENT_TO_API[single as JobEmploymentType]) {
          query.employmentType = EMPLOYMENT_TO_API[single as JobEmploymentType]
        }
        break
      case 'createdBy':
        if (single) query.createdBy = userId(single)
        break
      case 'assignee':
      case 'managedBy':
        if (single) query.assignee = userId(single)
        break
      case 'location':
        if (single === 'Anywhere') query.locationMode = 'anywhere'
        else if (single && /^[A-Z]{2}$/.test(single)) query.market = single
        break
      case 'createdOn':
        // One day from the calendar: from and to are the same date.
        if (single) {
          query.createdFrom = single
          query.createdTo = single
        }
        break
      default:
        break
    }
  }

  if (sort?.field === 'dateCreated') {
    query.sort = 'created_at'
    query.order = sort.direction
  } else if (sort?.field === 'lastModified') {
    query.sort = 'updated_at'
    query.order = sort.direction
  }
  return query
}

/**
 * What to tell the user when a call fails: the API's own message, with the
 * first field it names when it is a validation error.
 */
function apiMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const body = (error as { response?: { data?: { error?: ApiError } } })?.response?.data?.error
  if (!body?.message) return fallback
  const field = body.details?.fields?.[0]?.message
  return field ? capitalise(field) : capitalise(body.message)
}

interface ApiError {
  code?: string
  message?: string
  details?: { fields?: { path?: string; message?: string }[] }
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export type { Lookups }
export {
  BULK_ACTIONS,
  apiMessage,
  serverJobQuery,
  EMPLOYMENT_FROM_API,
  EMPLOYMENT_TO_API,
  WORKPLACE_FROM_API,
  STATUS_TO_API,
  WORKPLACE_TO_API,
  colourFor,
  countsByStatus,
  jobListParams,
  toJob,
  toManager,
  toStatus,
  toTemplate,
  transitionFor,
}
