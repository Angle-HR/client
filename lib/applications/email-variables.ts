/**
 * Email variables (Figma: Email and templates, 10670:731750). A variable is
 * written `{{key}}` in a subject or body, or `{{key|fallback}}` once someone has
 * given it a fallback (or, for a field only they can fill in, its value).
 *
 * Figma's four states (10670:731949):
 * - Resolved: the data exists, e.g. the candidate's first name (teal).
 * - Input: someone has to give it, such as an interview's booking link (blue).
 * - Missing: a field we know, with no data for this candidate (amber). It
 *   blocks sending until it is fixed, except the ones Figma's error table
 *   (10670:731968) says are left out or replaced by a fallback.
 * - Invalid: an unknown variable or a typo, e.g. `{{frist_name}}` (red, wavy).
 *
 * Not in the API yet: the server fills its own four placeholders
 * (PLACEHOLDERS), so the composer fills the rest itself before it sends.
 */

type VariableStatus = 'resolved' | 'input' | 'missing' | 'invalid'

type VariableGroupKey =
  | 'candidate'
  | 'job'
  | 'interview'
  | 'interviewer'
  | 'offer'
  | 'sender'
  | 'company'

interface VariableGroup {
  key: VariableGroupKey
  /** Figma's Add variable menu (10670:731779). */
  label: string
  icon: string
}

interface VariableDef {
  key: string
  group: VariableGroupKey
  /** The row in the group's submenu. */
  label: string
  /** Only someone writing the email can give it: Figma's Input state. */
  input?: boolean
  /** Figma's "Variables that block send": no email goes until it has a value. */
  blocks: boolean
  /** The fallback field's helper text (Figma's "Fallback helper text"). */
  hint: string
  /** What the banner says when it has no data (Figma's "Error message"). */
  problem: string
  /** The banner's button (Figma's "Action"), where there is a page to go to. */
  action?: { label: string; href: string }
}

const VARIABLE_GROUPS: ReadonlyArray<VariableGroup> = [
  { key: 'candidate', label: 'Candidate Name', icon: 'user-circle-solid' },
  { key: 'job', label: 'Job title', icon: 'briefcase-solid' },
  { key: 'interview', label: 'Interview', icon: 'calendar-date-range-solid' },
  { key: 'interviewer', label: 'Interviewer', icon: 'chat-bubble-left-right-solid' },
  // Not in Figma's menu: Figma's offer mail has both, as Inputs (11311:256585).
  { key: 'offer', label: 'Offer', icon: 'document-text-solid' },
  { key: 'sender', label: 'Sender', icon: 'identification-solid' },
  { key: 'company', label: 'Company', icon: 'building-office-2-solid' },
]

const LEAVE_OUT = 'Leave empty to omit'
const COMPANY_SETTINGS = { label: 'Open company settings', href: '/dashboard/settings/company' }

/**
 * Figma's error table (10670:731968), word for word, including its "this
 * mails". Rows Figma doesn't have are marked.
 */
const VARIABLES: ReadonlyArray<VariableDef> = [
  {
    key: 'first_name',
    group: 'candidate',
    label: 'First name',
    blocks: false,
    hint: 'E.g. Applicant, Sir/Ma',
    problem: 'No name for this candidate. Fallback will be used.',
  },
  {
    key: 'last_name',
    group: 'candidate',
    label: 'Last name',
    blocks: false,
    hint: 'E.g. Applicant, Sir/Ma',
    problem: 'No name for this candidate. Fallback will be used.',
  },
  {
    key: 'full_name',
    group: 'candidate',
    label: 'Full name',
    blocks: false,
    hint: 'E.g. Applicant, Sir/Ma',
    problem: 'No name for this candidate. Fallback will be used.',
  },
  {
    key: 'job_title',
    group: 'job',
    label: 'Job title',
    blocks: true,
    hint: 'E.g. Product Designer',
    problem: 'No job is linked to the job title',
  },
  {
    key: 'interview_date',
    group: 'interview',
    label: 'Date',
    input: true,
    blocks: true,
    hint: 'E.g. Monday 12 January at 10:00',
    problem: 'Add the interview date before sending.',
  },
  {
    key: 'duration',
    group: 'interview',
    label: 'Duration',
    input: true,
    blocks: true,
    hint: 'E.g. 45 minutes',
    problem: 'Missing interview duration',
  },
  {
    key: 'meeting_link',
    group: 'interview',
    label: 'Meeting link',
    input: true,
    blocks: true,
    hint: 'E.g. https://meet.google.com/…',
    problem: 'Add a meeting link so the candidate can join.',
  },
  {
    // Not in Figma's table: Figma's interview invite has it, as an Input.
    key: 'booking_link',
    group: 'interview',
    label: 'Booking link',
    input: true,
    blocks: true,
    hint: 'E.g. https://cal.com/…',
    problem: 'Add a booking link so the candidate can pick a time.',
  },
  {
    key: 'interviewer_name',
    group: 'interviewer',
    label: 'Name',
    blocks: true,
    hint: 'E.g. our Head of Design',
    problem: 'Add an interview to this mails',
  },
  {
    key: 'interviewer_title',
    group: 'interviewer',
    label: 'Job title',
    blocks: false,
    hint: LEAVE_OUT,
    problem: 'No job title for this interviewer. It will be left out.',
  },
  {
    key: 'offer_link',
    group: 'offer',
    label: 'Offer link',
    input: true,
    blocks: true,
    hint: 'E.g. https://tryopenhr.com/offers/…',
    problem: 'Add the link to the offer.',
  },
  {
    key: 'offer_deadline',
    group: 'offer',
    label: 'Offer deadline',
    input: true,
    blocks: true,
    hint: 'E.g. 12 January 2027',
    problem: 'Add the date to answer by.',
  },
  {
    key: 'sender_name',
    group: 'sender',
    label: 'Name',
    blocks: true,
    hint: 'E.g. The hiring team',
    problem: 'Your name is missing',
  },
  {
    key: 'sender_title',
    group: 'sender',
    label: 'Job title',
    blocks: false,
    hint: LEAVE_OUT,
    problem: 'Your job title is missing. It will be left out.',
  },
  {
    key: 'sender_phone',
    group: 'sender',
    label: 'Phone',
    blocks: false,
    hint: LEAVE_OUT,
    problem: 'Your phone number is missing. It will be left out.',
  },
  {
    key: 'company_name',
    group: 'company',
    label: 'Name',
    blocks: true,
    hint: 'E.g. Open HR',
    problem: 'Company name is missing',
    action: COMPANY_SETTINGS,
  },
  {
    key: 'privacy_notice_link',
    group: 'company',
    label: 'Privacy notice link',
    blocks: true,
    hint: 'E.g. https://example.com/privacy',
    problem: 'Privacy notice link is missing',
    action: COMPANY_SETTINGS,
  },
  {
    // Not in Figma's table: Figma's disqualification email has it, as an Input.
    key: 'careers_page',
    group: 'company',
    label: 'Careers page',
    input: true,
    blocks: true,
    hint: 'E.g. https://example.com/careers',
    problem: 'Add a link to your careers page.',
  },
]

/** The API's own placeholder names (PLACEHOLDERS) mean the same as these. */
const ALIASES: Readonly<Record<string, string>> = {
  candidate_name: 'full_name',
  company: 'company_name',
}

const BY_KEY = new Map(VARIABLES.map((def) => [def.key, def]))

function variableDef(key: string): VariableDef | undefined {
  return BY_KEY.get(ALIASES[key] ?? key)
}

/** What the composer knows: a value per variable key, or nothing. */
type VariableData = Readonly<Partial<Record<string, string>>>

interface VariableToken {
  /** As written, e.g. `{{first_name|Applicant}}`. */
  raw: string
  key: string
  /** Undefined until someone saves one; an empty string leaves it out, unless it `blocks`. */
  fallback?: string
  start: number
  end: number
}

const TOKEN = /\{\{\s*([A-Za-z0-9_]+)\s*(?:\|([^{}]*))?\}\}/g

function variableTokens(text: string): VariableToken[] {
  return [...text.matchAll(TOKEN)].map((match) => ({
    raw: match[0],
    key: match[1] ?? '',
    fallback: match[2],
    start: match.index,
    end: match.index + match[0].length,
  }))
}

/** `{{key}}`, or `{{key|fallback}}` once a fallback is saved. */
function variableToken(key: string, fallback?: string): string {
  return fallback === undefined ? `{{${key}}}` : `{{${key}|${fallback.replace(/[{}]/g, '')}}}`
}

/** The name Figma draws in a chip that has no value: `{first_name}`. */
function variableName(key: string): string {
  return `{${key}}`
}

/** The value a variable is filled with, if it has one. */
function valueOf(token: Pick<VariableToken, 'key'>, data: VariableData): string | undefined {
  const value = data[ALIASES[token.key] ?? token.key]?.trim()
  return value ? value : undefined
}

function variableStatus(
  token: Pick<VariableToken, 'key' | 'fallback'>,
  data: VariableData,
): VariableStatus {
  const def = variableDef(token.key)
  if (valueOf(token, data) !== undefined && def) return 'resolved'
  // Saved empty, it is left out ("Leave empty to omit"), except one the email
  // can't go without, such as a link: that still needs its value.
  if (token.fallback !== undefined && (token.fallback.trim() || !def?.blocks)) return 'resolved'
  if (!def) return 'invalid'
  return def.input ? 'input' : 'missing'
}

/** What the chip shows: the value, the fallback, or `{key}`. */
function variableText(token: Pick<VariableToken, 'key' | 'fallback'>, data: VariableData): string {
  return valueOf(token, data) ?? (token.fallback || variableName(token.key))
}

/** Figma's hover tooltips on Email/Variables (10224:289963). */
function variableTooltip(
  token: Pick<VariableToken, 'key' | 'fallback'>,
  data: VariableData,
): string {
  switch (variableStatus(token, data)) {
    case 'resolved':
      return token.fallback === '' && valueOf(token, data) === undefined
        ? 'Left out' // Not in Figma: a saved empty fallback.
        : variableName(token.key)
    case 'input':
      return 'Add input'
    case 'missing':
      return 'Data missing'
    case 'invalid':
      return 'Invalid Variable'
  }
}

interface VariableProblem {
  key: string
  message: string
  /** Stops the email being sent (Figma's red banner); otherwise it explains (neutral). */
  blocks: boolean
  action?: { label: string; href: string }
}

/**
 * What is wrong with the variables in these texts, blocking ones first, one
 * per variable. Figma's banner under the message shows the first.
 */
function variableProblems(texts: ReadonlyArray<string>, data: VariableData): VariableProblem[] {
  const seen = new Set<string>()
  const problems: VariableProblem[] = []
  for (const token of texts.flatMap(variableTokens)) {
    if (seen.has(token.key)) continue
    seen.add(token.key)
    const status = variableStatus(token, data)
    if (status === 'resolved') continue
    const def = variableDef(token.key)
    if (!def) {
      // Figma: No “{Role_ttitle}”, add role title or a fallback.
      problems.push({
        key: token.key,
        message: `No “${variableName(token.key)}”, add ${token.key.replace(/_/g, ' ').toLowerCase()} or a fallback`,
        blocks: true,
      })
      continue
    }
    problems.push({ key: token.key, message: def.problem, blocks: def.blocks, action: def.action })
  }
  return problems.sort((a, b) => Number(b.blocks) - Number(a.blocks))
}

/**
 * The text with every variable filled: its value, else its fallback, else
 * nothing. A line left empty by a left-out variable goes too, so a missing
 * job title under the signature leaves no gap.
 */
function fillVariables(text: string, data: VariableData): string {
  return text
    .split('\n')
    .flatMap((line) => {
      const tokens = variableTokens(line)
      if (tokens.length === 0) return [line]
      const filled = line.replace(TOKEN, (_whole, key: string, fallback?: string) => {
        return valueOf({ key }, data) ?? fallback ?? ''
      })
      return filled.trim() === '' ? [] : [filled.replace(/[ \t]+$/, '')]
    })
    .join('\n')
}

/** Fills only the variables that have a value, leaving the rest to be fixed. */
function fillKnownVariables(text: string, data: VariableData): string {
  return text.replace(TOKEN, (whole, key: string) => valueOf({ key }, data) ?? whole)
}

function variablesIn(group: VariableGroupKey): VariableDef[] {
  return VARIABLES.filter((def) => def.group === group)
}

export {
  VARIABLES,
  VARIABLE_GROUPS,
  fillKnownVariables,
  fillVariables,
  variableDef,
  variableName,
  variableProblems,
  variableStatus,
  variableText,
  variableToken,
  variableTokens,
  variableTooltip,
  variablesIn,
}
export type {
  VariableData,
  VariableDef,
  VariableGroup,
  VariableGroupKey,
  VariableProblem,
  VariableStatus,
  VariableToken,
}
