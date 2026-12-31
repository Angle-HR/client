import type { ContractDocument } from './contract'

/** The emails a contract goes with. */

interface EmailWords {
  subject: string
  body: string
}

/** Figma's Offer Mail (11311:256585), word for word. */
const OFFER_EMAIL: EmailWords = {
  subject: 'OFFER LETTER',
  body: `Dear {{first_name}},

We’re delighted to offer you the role of {{job_title}} at {{company_name}}.

This offer is subject to satisfactory references and proof of your right to work. Your full terms will follow in your contract.

{{offer_link}}

Please accept or decline in OpenHR by {{offer_deadline}}. If you have any questions, just reply to this email.

We’re excited to have you join us.

Kind regards,`,
}

const POSITION_CLOSED: EmailWords = {
  subject: 'An update on your offer',
  body: `Hi {{first_name}},

I’m sorry to tell you that we have to withdraw our offer for the {{job_title}} role at {{company_name}}. The position is now closed, and the link to your contract no longer works.

Thank you for the time you gave us. We’d be glad to hear from you about other roles.

Best,
{{sender_name}}`,
}

const BACKGROUND_CHECK: EmailWords = {
  subject: 'An update on your offer',
  body: `Hi {{first_name}},

Our offer for the {{job_title}} role at {{company_name}} was subject to satisfactory checks and references. After reviewing them, we’re not able to go ahead, and the link to your contract no longer works.

If you think something in them is wrong, reply to this email and we’ll look at it with you.

Best,
{{sender_name}}`,
}

const WORK_ELIGIBILITY: EmailWords = {
  subject: 'An update on your offer',
  body: `Hi {{first_name}},

Our offer for the {{job_title}} role at {{company_name}} was subject to proof of your right to work where the role is based. We couldn’t confirm it, so we have to withdraw the offer, and the link to your contract no longer works.

If this has changed or you think it’s a mistake, reply to this email.

Best,
{{sender_name}}`,
}

/** The one reason Figma's table (11527:494118) answers with a change, not a withdrawal. */
const SENT_WITH_ERRORS = 'Offer sent with errors'
/** The one reason it wants a note with. */
const OTHER_REASON = 'Other'

/** Which email each reason starts from, by Figma's table. Their words aren't in Figma. */
function withdrawalEmail(reason: string): EmailWords {
  switch (reason) {
    case 'Background or reference check':
      return BACKGROUND_CHECK
    case 'Not eligible to work in this location':
      return WORK_ELIGIBILITY
    default:
      return POSITION_CLOSED
  }
}

/** Whether someone from the company has a place to sign on it. */
function companySigns(document: ContractDocument | null): boolean {
  return Boolean(
    document?.fields.some((field) => field.party === 'company' && field.kind === 'signature'),
  )
}

export { OFFER_EMAIL, OTHER_REASON, SENT_WITH_ERRORS, companySigns, withdrawalEmail }
export type { EmailWords }
