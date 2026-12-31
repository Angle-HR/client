'use client'

import { useState, type ReactElement } from 'react'

import { ComposerWindow, type EmailText } from '@/components/applications/email-composer'
import { EmailDialog } from '@/components/applications/email-dialog'
import { useMessage } from '@/components/contracts/withdraw-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { OFFER_EMAIL } from '@/lib/contracts/emails'
import { requests } from '@/lib/requests'

import type { ComposerFile } from '@/components/applications/email-composer'
import type { JobToastState } from '@/components/jobs/job-toast'
import type { MessageBody } from '@/lib/applications/communications'

/** How long the candidate has to answer, the API's own default. Figma doesn't ask. */
const DAYS_TO_ANSWER = 7
const LETTER = 'offer-letter'

interface OfferMailDialogProps {
  jobId: string
  appId: string
  contractId: string
  candidateName: string
  pending: boolean
  onSend: (email: MessageBody, days: number, fail: (cause: unknown) => void) => void
  onToast: (toast: Omit<JobToastState, 'id'>) => void
  onClose: () => void
}

/**
 * The email a contract goes with, its link in the words and the letter
 * attached (Figma's Offer Mail, 11311:256585). `{offer_link}` and
 * `{offer_deadline}` are filled in here, so nobody has to.
 */
function OfferMailDialog({
  jobId,
  appId,
  contractId,
  candidateName,
  pending,
  onSend,
  onToast,
  onClose,
}: OfferMailDialogProps): ReactElement {
  const [draft, setDraft] = useState<EmailText>(OFFER_EMAIL)
  const [files, setFiles] = useState<ComposerFile[]>([
    { id: LETTER, filename: 'Offer-letter.pdf', contentType: 'application/pdf' },
  ])
  // Kept from when it opened, so it doesn't change under what is being written.
  const [deadline] = useState(() =>
    new Date(Date.now() + DAYS_TO_ANSWER * 86_400_000).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  )
  const { data, message, withCcAndBcc } = useMessage(jobId, candidateName, {
    offer_link: `${window.location.origin}/offers/${contractId}`,
    offer_deadline: deadline,
  })

  function add(file: File, fail: (cause: unknown) => void): void {
    const id = crypto.randomUUID()
    setFiles((all) => [
      ...all,
      { id, filename: file.name, contentType: file.type, file, upload: { progress: 0 } },
    ])
    const progress = (value: number): void =>
      setFiles((all) =>
        all.map((item) => (item.id === id ? { ...item, upload: { progress: value } } : item)),
      )
    requests.uploadApplicationAttachment(jobId, appId, file, { onUploadProgress: progress }).then(
      (saved) =>
        setFiles((all) =>
          all.map((item) => (item.id === id ? { ...item, id: saved.id, upload: undefined } : item)),
        ),
      (cause: unknown) => {
        setFiles((all) => all.filter((item) => item.id !== id))
        fail(cause)
      },
    )
  }

  return (
    <EmailDialog
      title="Offer Mail"
      icon={<DashboardIcon name="envelope-solid" size={14} />}
      onClose={onClose}
    >
      <ComposerWindow
        jobId={jobId}
        recipients={[candidateName]}
        data={data}
        withCcAndBcc={withCcAndBcc}
        surface="plain"
        value={draft}
        onValueChange={setDraft}
        files={{
          attached: files,
          uploading: files.some((file) => file.upload),
          onAdd: add,
          onRemove: (id) => setFiles((all) => all.filter((file) => file.id !== id)),
        }}
        sending={pending}
        sendLabel="Send offer mail"
        onBack={onClose}
        onToast={onToast}
        onSend={(email, fail) => {
          // The server attaches the letter itself: only it can make the PDF.
          const ids = files.map((file) => file.id).filter((id) => id !== LETTER)
          onSend(
            { ...message(email), attachment_ids: ids.length ? ids : undefined },
            DAYS_TO_ANSWER,
            fail,
          )
        }}
      />
    </EmailDialog>
  )
}

export { OfferMailDialog }
