'use client'

import { EmailComposer } from '@/components/applications/email-composer'
import { BannerSmall, Modal } from '@/components/ui'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { Message } from '@/lib/applications/communications'
import type { ReactElement } from 'react'

/**
 * Figma 11311:253922, "Disqualification email": changes a scheduled email from
 * the pencil under Next up. When it goes stays as it was; Back leaves the
 * email alone. Any other scheduled email, which Figma doesn't draw, is a
 * "Scheduled email" with no reason.
 */
function ScheduledEmailDialog({
  jobId,
  appId,
  candidateName,
  message,
  rejection,
  reason,
  withCcAndBcc,
  onSaved,
  onClose,
  onToast,
}: {
  jobId: string
  appId: string
  candidateName: string
  message: Message
  /** It tells them they were disqualified. */
  rejection: boolean
  /** Why they were, in words; empty when it isn't known. */
  reason: string
  withCcAndBcc: boolean
  /** Told the email that took its place. */
  onSaved: (saved: Message) => void
  onClose: () => void
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
}): ReactElement {
  const files = message.attachments.map((file) => file.filename)
  return (
    <Modal
      open
      title={rejection ? 'Disqualification email' : 'Scheduled email'}
      onClose={onClose}
      width={661}
      gap={24}
    >
      {rejection && reason ? (
        <p className="text-body-s leading-19_5 font-medium text-trim-cap-lines text-text-secondary">
          Reason: {reason}
        </p>
      ) : null}
      {files.length > 0 ? (
        // Not in Figma: the API keeps an email's files with that email, so the
        // one that takes its place starts without them.
        <BannerSmall state="info" showCloseButton={false} withButton={false} className="w-full">
          {`If you save changes, attach ${files.join(', ')} again.`}
        </BannerSmall>
      ) : null}
      <EmailComposer
        jobId={jobId}
        appId={appId}
        candidateName={candidateName}
        withCcAndBcc={withCcAndBcc || message.cc.length > 0 || message.bcc.length > 0}
        surface="plain"
        sendLabel="Save Edit"
        editing={message}
        onEdited={onSaved}
        onBack={onClose}
        onToast={onToast}
      />
    </Modal>
  )
}

export { ScheduledEmailDialog }
