/**
 * The resume as the server reads it (Figma's Parsed view, 10670:730212).
 *
 * Not in the API yet: the local mock answers `GET …/parsed-resume`, and staging
 * answers 404, which the panel shows as "no parsed version yet".
 */

interface ApiParsedRole {
  title?: string
  company?: string
  company_url?: string
  /** "2022-01": the month the role started. */
  start?: string
  /** "2024-06", or empty while it's the candidate's current role. */
  end?: string
  highlights?: string[]
}

interface ApiParsedSchool {
  degree?: string
  school?: string
  school_url?: string
  start_year?: number
  end_year?: number
  /** Lines under the course, such as "Grade: 4.5/5". */
  details?: string[]
}

interface ApiParsedResume {
  summary?: string
  experience?: ApiParsedRole[]
  education?: ApiParsedSchool[]
  skills?: string[]
  languages?: string[]
}

/** A year and a month, the month counted from 0 (January). */
interface YearMonth {
  year: number
  month: number
}

interface ParsedRole {
  title: string
  company: string
  companyUrl?: string
  start: YearMonth | null
  /** Null while it's the candidate's current role. */
  end: YearMonth | null
  highlights: string[]
}

interface ParsedSchool {
  degree: string
  school: string
  schoolUrl?: string
  startYear?: number
  endYear?: number
  details: string[]
}

interface ParsedResume {
  summary: string
  experience: ParsedRole[]
  education: ParsedSchool[]
  skills: string[]
  languages: string[]
}

function toYearMonth(value: string | undefined): YearMonth | null {
  const match = /^(\d{4})-(\d{1,2})/.exec(value ?? '')
  if (!match) return null
  const month = Number(match[2]) - 1
  return month >= 0 && month < 12 ? { year: Number(match[1]), month } : null
}

const texts = (list: unknown): string[] =>
  Array.isArray(list)
    ? list.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : []

function toParsedResume(row: ApiParsedResume): ParsedResume {
  return {
    summary: row.summary?.trim() ?? '',
    experience: (row.experience ?? []).map((role) => ({
      title: role.title?.trim() || 'Role',
      company: role.company?.trim() ?? '',
      companyUrl: role.company_url || undefined,
      start: toYearMonth(role.start),
      end: toYearMonth(role.end),
      highlights: texts(role.highlights),
    })),
    education: (row.education ?? []).map((school) => ({
      degree: school.degree?.trim() || 'Course',
      school: school.school?.trim() ?? '',
      schoolUrl: school.school_url || undefined,
      startYear: school.start_year || undefined,
      endYear: school.end_year || undefined,
      details: texts(school.details),
    })),
    skills: texts(row.skills),
    languages: texts(row.languages),
  }
}

function monthIndex(at: YearMonth): number {
  return at.year * 12 + at.month
}

function thisMonth(now: Date): YearMonth {
  return { year: now.getFullYear(), month: now.getMonth() }
}

/** How many whole months a role ran, to now while it's current. */
function roleMonths(role: ParsedRole, now: Date): number {
  if (!role.start) return 0
  return Math.max(0, monthIndex(role.end ?? thisMonth(now)) - monthIndex(role.start))
}

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`

/** Figma's "(2 years 5 months)" beside a role; "11 months" or "2 years" alone. */
function spanText(months: number): string {
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (years === 0) return plural(rest, 'month', 'months')
  return rest === 0
    ? plural(years, 'year', 'years')
    : `${plural(years, 'year', 'years')} ${plural(rest, 'month', 'months')}`
}

/** Figma's "2 yrs 8 mos" over the roles. Figma only shows plurals; one is "1 yr". */
function tenureText(months: number): string {
  return `${plural(Math.floor(months / 12), 'yr', 'yrs')} ${plural(months % 12, 'mo', 'mos')}`
}

const MONTH_NAME = new Intl.DateTimeFormat('en-US', { month: 'short' })

function monthText(at: YearMonth): string {
  return `${MONTH_NAME.format(new Date(at.year, at.month, 1))} ${at.year}`
}

/**
 * Figma's "Jan 2022 - Jun 2024 (2 years 5 months)". A current role ends in
 * "Present", which Figma doesn't draw.
 */
function roleDates(role: ParsedRole, now: Date): string {
  if (!role.start) return ''
  const range = `${monthText(role.start)} - ${role.end ? monthText(role.end) : 'Present'}`
  return `${range} (${spanText(roleMonths(role, now))})`
}

interface Tenure {
  average: number
  /** Null when no role is current. */
  current: number | null
  total: number
}

/**
 * Figma's three numbers over Work Experience. Total counts each month once, so
 * roles that overlap don't add up to more time than passed.
 */
function tenure(roles: ReadonlyArray<ParsedRole>, now: Date): Tenure {
  const dated = roles.filter((role) => role.start)
  const months = dated.map((role) => roleMonths(role, now))
  const average = months.length
    ? Math.round(months.reduce((sum, value) => sum + value, 0) / months.length)
    : 0
  const current = dated.find((role) => !role.end)
  const covered = new Set<number>()
  for (const role of dated) {
    const from = monthIndex(role.start as YearMonth)
    const to = monthIndex(role.end ?? thisMonth(now))
    for (let index = from; index < to; index += 1) covered.add(index)
  }
  return {
    average,
    current: current ? roleMonths(current, now) : null,
    total: covered.size,
  }
}

const normalise = (word: string): string => word.trim().toLowerCase().replace(/\s+/g, ' ')

/** Which of the candidate's skills are among the job's keywords, ignoring case. */
function keywordMatches(
  skills: ReadonlyArray<string>,
  keywords: ReadonlyArray<string>,
): { matched: Set<string>; count: number } {
  const wanted = new Set(keywords.map(normalise))
  const matched = new Set(skills.filter((skill) => wanted.has(normalise(skill))))
  const found = new Set([...matched].map(normalise))
  return { matched, count: found.size }
}

export { keywordMatches, roleDates, roleMonths, spanText, tenure, tenureText, toParsedResume }
export type { ApiParsedResume, ParsedResume, ParsedRole, ParsedSchool, Tenure, YearMonth }
