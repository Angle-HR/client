'use client'

import { useState, type ReactElement } from 'react'

import { AddressField } from '@/components/applications/address-field'
import { SignatureView } from '@/components/applications/signatures/signature-view'
import { QuestionDialog, Sentence } from '@/components/contracts/question-dialog'
import { HelperText, LabelWrapper } from '@/components/ui'
import { FileUploadedItem } from '@/components/ui/file-upload'
import { TextareaField } from '@/components/ui/textarea'
import { attachmentFormat, type Message } from '@/lib/applications/communications'
import { formatDateTime } from '@/lib/dates'
import { useForwardApplicationEmail } from '@/lib/mutations'
import { usePeople } from '@/lib/queries'

import type { JobManager } from '@/lib/jobs/types'

interface ForwardDialogProps {
  jobId: string
  appId: string
  message: Message
  candidateName: string
  /** Sent: what to say about it. */
  onDone: (text: string) => void
  onClose: () => void
}

/**
 * Passes a sent email on to teammates. Figma has the button (10102:668017) and
 * no more, so this dialog is the code's own, made of the parts others use.
 * Teammates only, since these emails hold a candidate's details.
 */
function ForwardDialog({
  jobId,
  appId,
  message,
  candidateName,
  onDone,
  onClose,
}: ForwardDialogProps): ReactElement {
  const people = usePeople()
  const forward = useForwardApplicationEmail(jobId, appId)
  const [to, setTo] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [refused, setRefused] = useState(false)
  const [nobody, setNobody] = useState(false)

  const team = (people.data ?? []).filter((person) => person.id && person.email)
  const chosen = to
    .map((address) => team.find((person) => person.email === address))
    .filter((person): person is JobManager => person !== undefined)
  const problem = refused
    ? 'Choose someone on your team'
    : nobody
      ? 'Add at least one teammate'
      : ''

  function send(): void {
    if (refused) return
    if (chosen.length === 0) {
      setNobody(true)
      return
    }
    forward.mutate(
      {
        messageId: message.id,
        user_ids: chosen.map((person) => person.id ?? ''),
        note: note.trim() || undefined,
      },
      {
        onSuccess: () =>
          onDone(
            `Email forwarded to ${chosen.length === 1 ? chosen[0]?.name : `${chosen.length} teammates`}`,
          ),
      },
    )
  }

  return (
    <QuestionDialog
      title="Forward email"
      icon="arrow-right-solid"
      width={500}
      confirm="Forward"
      pending={forward.isPending}
      error={forward.isError ? 'We couldn’t forward this email. Please try again.' : undefined}
      onConfirm={send}
      onClose={onClose}
    >
      <Sentence>Send a copy to people on your team. {candidateName} won’t be told.</Sentence>
      <div className="flex flex-col gap-[8px]">
        <LabelWrapper label="To" />
        {/* A line at rest too: with none, it doesn’t look like a field in here. The field draws its own over it. */}
        <div className="flex shadow-[inset_0_-1px_0_0_var(--color-border-light)]">
          <AddressField
            label="Forward to"
            addresses={to}
            people={team}
            taken={to}
            autoFocus
            teamOnly
            onInvalid={setRefused}
            onChange={(next) => {
              setTo(next)
              setNobody(false)
            }}
          />
        </div>
        <HelperText state={problem ? 'error' : 'neutral'}>
          {problem || 'Teammates only, as this email has the candidate’s details.'}
        </HelperText>
      </div>
      <div className="flex flex-col gap-[8px]">
        <LabelWrapper label="Message (optional)" htmlFor="forward-note" />
        <TextareaField
          id="forward-note"
          showToolbar={false}
          maxLength={2000}
          placeholder="Add a message for your team"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <section
        aria-label="Email to forward"
        // Focusable, so the keyboard can scroll a long one.
        tabIndex={0}
        className="flex max-h-[200px] flex-col gap-[10px] overflow-y-auto rounded-sm-8 border border-border-light p-[12px]"
      >
        <div className="flex flex-col gap-[2px]">
          <p className="text-body-s leading-19_5 font-semibold text-text-primary">
            {message.subject || '(No subject)'}
          </p>
          <p className="text-body-xs leading-19_2 text-text-tertiary">
            To {candidateName} · {formatDateTime(message.sentAt || message.createdAt)}
          </p>
        </div>
        <p className="text-body-s leading-19_5 break-words whitespace-pre-wrap text-text-secondary">
          {message.body}
        </p>
        {message.signatureHtml ? <SignatureView html={message.signatureHtml} /> : null}
        {message.attachments.length > 0 ? (
          <ul aria-label="Attachments" className="flex flex-wrap gap-[4px]">
            {message.attachments.map((file) => (
              <li key={file.id}>
                <FileUploadedItem
                  fileName={file.filename}
                  fileType={attachmentFormat(file)}
                  state="completed"
                  wrapped
                  removable={false}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </QuestionDialog>
  )
}

export { ForwardDialog }
