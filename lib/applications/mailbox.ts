/**
 * The person's own mailbox and calendar, connected so they can email
 * candidates and schedule interviews as themselves (Figma: Connect email and
 * calendar, 11311:249555).
 *
 * Not in the API yet: only the local mock API (scripts/mock-api) answers
 * `/hiring/mailbox`. Where it is missing (staging), `getMailbox` gives null and
 * email works as it does today, sent by Open HR with no connection needed.
 */

type MailboxProvider = 'google' | 'microsoft'

interface ApiMailbox {
  provider?: string
  email?: string
  /** Sending and replying as the person. */
  mail?: boolean
  /** Adding and updating events in their calendar. */
  calendar?: boolean
}

interface Mailbox {
  /** Null until they connect one. */
  provider: MailboxProvider | null
  email: string
  canEmail: boolean
  canSchedule: boolean
}

const PROVIDER_NAMES: Record<MailboxProvider, string> = {
  google: 'Google',
  microsoft: 'Microsoft',
}

function toMailbox(api: ApiMailbox | undefined): Mailbox {
  const provider = api?.provider === 'google' || api?.provider === 'microsoft' ? api.provider : null
  return {
    provider,
    email: api?.email ?? '',
    canEmail: Boolean(provider && api?.mail),
    canSchedule: Boolean(provider && api?.calendar),
  }
}

/** Whether a mailbox must be connected before this, when the API knows about mailboxes. */
function needsMailbox(mailbox: Mailbox | null | undefined, use: 'email' | 'schedule'): boolean {
  if (!mailbox) return false
  return use === 'email' ? !mailbox.canEmail : !mailbox.canSchedule
}

export { PROVIDER_NAMES, needsMailbox, toMailbox }
export type { ApiMailbox, Mailbox, MailboxProvider }
