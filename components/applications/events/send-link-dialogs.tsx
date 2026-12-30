'use client'

import { useMemo, useState, type ReactElement } from 'react'

import {
  ComposerWindow,
  filledEmail,
  nameVariables,
  useSharedVariables,
  type EmailText,
} from '@/components/applications/email-composer'
import { EmailDialog } from '@/components/applications/email-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Divider, Modal, ModalActions, RadioButton, TextButton } from '@/components/ui'
import { bookingAddress, bookingUrl } from '@/lib/applications/events'
import { useBookingActions } from '@/lib/mutations'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { BookingLink } from '@/lib/applications/events'

/** Which booking link to send (Figma: Send booking Link, 12289:176996). */
function ChooseLinkDialog({
  links,
  onCreate,
  onContinue,
  onClose,
}: {
  links: ReadonlyArray<BookingLink>
  onCreate: () => void
  onContinue: (link: BookingLink) => void
  onClose: () => void
}): ReactElement {
  const [picked, setPicked] = useState(links[0]?.id)
  const chosen = links.find((link) => link.id === picked)
  return (
    <Modal
      open
      title="Send booking Link"
      icon={<DashboardIcon name="link-solid" size={14} />}
      onClose={onClose}
      width={500}
    >
      <div className="flex flex-col gap-[16px]">
        <div
          role="radiogroup"
          aria-label="Booking link"
          className="flex max-h-[300px] flex-col gap-[6px] overflow-y-auto"
        >
          {links.map((link) => (
            <label
              key={link.id}
              className="flex h-[32px] shrink-0 cursor-pointer items-center gap-[4px] rounded-sm-8 px-[4px] transition-colors duration-100 ease-figma-out hover:bg-bg-input-hover hover:ease-figma-in"
            >
              <RadioButton
                textPosition="none"
                name="booking-link"
                checked={link.id === picked}
                onChange={() => setPicked(link.id)}
                aria-label={`${link.title}, ${bookingAddress(link)}`}
              />
              <span className="min-w-0 truncate text-body-s text-text-primary">
                {link.title}
                <span className="text-text-light"> · {bookingAddress(link)}</span>
              </span>
            </label>
          ))}
        </div>
        <Divider width="hairline" />
      </div>
      <TextButton
        size="sm"
        wrapped
        underline="never"
        className="self-start"
        iconLeft={<DashboardIcon name="link-solid" size={10} />}
        onClick={onCreate}
      >
        Create new Link
      </TextButton>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          disabled={!chosen}
          onClick={() => chosen && onContinue(chosen)}
        >
          Continue
        </Button>
      </ModalActions>
    </Modal>
  )
}

/** Figma's text (12289:175184), its variables filled for the candidate. */
const BOOKING_MAIL: EmailText = {
  subject: 'Interview Invitation',
  body: `Hi {{first_name}},

We are super excited to invite you to an interview with us for the {{job_title}} role at {{company_name}}

You can pick a time that suits you here: {{booking_link}}

Best,
{{sender_name}}`,
}

/** The email a booking link goes out in (Figma: Event booking mail, 12289:175184). */
function BookingMailDialog({
  jobId,
  appId,
  candidateName,
  link,
  withCcAndBcc,
  onBack,
  onSent,
  onToast,
  onClose,
}: {
  jobId: string
  appId: string
  candidateName: string
  link: BookingLink
  withCcAndBcc: boolean
  onBack: () => void
  onSent: (sentId: string) => void
  onToast: (toast: Omit<JobToastState, 'id'>) => void
  onClose: () => void
}): ReactElement {
  const shared = useSharedVariables(jobId)
  const { send } = useBookingActions(jobId, appId)
  const url = bookingUrl(link)
  const data = useMemo(
    () => ({ ...shared, ...nameVariables(candidateName), booking_link: url }),
    [shared, candidateName, url],
  )
  return (
    <EmailDialog title="Event booking mail" padding={10} onClose={onClose}>
      <ComposerWindow
        jobId={jobId}
        recipients={[candidateName]}
        data={data}
        withCcAndBcc={withCcAndBcc}
        surface="plain"
        initial={BOOKING_MAIL}
        sending={send.isPending}
        onBack={onBack}
        onToast={onToast}
        onSend={(draft, fail) =>
          send.mutate(
            {
              linkId: link.id,
              message: {
                ...filledEmail(draft, data),
                signature_html: draft.signatureHtml,
                cc: withCcAndBcc && draft.cc.length ? draft.cc : undefined,
                bcc: withCcAndBcc && draft.bcc.length ? draft.bcc : undefined,
              },
            },
            { onSuccess: (sent) => onSent(sent.id), onError: fail },
          )
        }
      />
    </EmailDialog>
  )
}

export { BookingMailDialog, ChooseLinkDialog }
