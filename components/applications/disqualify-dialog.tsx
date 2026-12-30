'use client'

import { useRef, useState, type ReactElement } from 'react'

import {
  ComposerWindow,
  NAME_LABELS,
  filledEmail,
  nameVariables,
  useSharedVariables,
  type EmailDraft,
  type EmailText,
} from '@/components/applications/email-composer'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, InputSelection, Modal, ModalActions, RadioButton, Textarea } from '@/components/ui'
import { DISQUALIFY_REASON_GROUPS, rememberReason } from '@/lib/applications/disqualify-reasons'
import { reasonNeedsNote } from '@/lib/applications/pipeline'
import { disqualifyNote } from '@/lib/applications/stages'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { SelectOption } from '@/components/ui'
import type { MessageBody } from '@/lib/applications/communications'

/** Figma's reasons as the select lists them, under their group's title. */
const REASON_OPTIONS: SelectOption[] = DISQUALIFY_REASON_GROUPS.flatMap((group) =>
  group.reasons.map((reason) => ({
    value: reason.code,
    label: reason.label,
    group: group.title,
  })),
)

interface NoteFieldProps {
  value: string
  onChange: (note: string) => void
  /** "Other (requires a note)" makes the note required (12, 13). */
  required: boolean
  /** Whether an empty required note says so yet; from the start unless told. */
  showMissing?: boolean
  /** Without its label, as the panel's Disqualify menu draws it (Figma 11311:254553). */
  bare?: boolean
}

/** The private note, with its helper copy and the error when a required note is empty. */
function NoteField({
  value,
  onChange,
  required,
  showMissing = true,
  bare = false,
}: NoteFieldProps): ReactElement {
  const missing = required && showMissing && !value.trim()
  const label = required ? 'Add a note' : 'Add a note (optional)'
  return (
    <Textarea
      label={bare ? undefined : label}
      aria-label={bare ? label : undefined}
      placeholder="Add context for your team"
      helperText="This will not be shared with the candidate"
      errorText={missing ? 'Enter a note' : undefined}
      showToolbar={false}
      rows={3}
      // The panel's menu isn't a modal, so it needs a modal's 200px said, or
      // dragging the corner has no end (the user's call, 30 Dec).
      maxHeight={bare ? 200 : undefined}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

interface DisqualifyDecision {
  reason: string
  note: string
  messages?: ReadonlyMap<string, MessageBody>
  /** One candidate's email, from the panel's menu (template, when it goes, edits). */
  message?: MessageBody
  /** False: no email at all ("Don’t notify", or "Send email" unticked). */
  sendEmail?: boolean
}

interface DisqualifyRecipient {
  id: string
  name: string
}

interface DisqualifyDialogProps {
  jobId: string
  /** Who is disqualified: one candidate, or every ticked one. */
  recipients: ReadonlyArray<DisqualifyRecipient>
  /** For several: the ✕ on a name leaves them out, so they aren't disqualified either. */
  onRemove?: (id: string) => void
  name: string
  pending: boolean
  onCancel: () => void
  /** The reason's code, the note, and each candidate's own email by application, or none at all. */
  onConfirm: (decision: DisqualifyDecision) => void
  /** "Template applied · Undo", from the email. */
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
}

/**
 * Disqualify from the table, for one candidate or every ticked one (Figma:
 * Disqualified from Table, 11311:249969): why, a private note and whether to
 * tell them (11311:250090), then the email itself (11311:250410). "Don't
 * notify" skips the email (11311:250575). Nothing happens before the last
 * button, and Back keeps what was written.
 */
function DisqualifyDialog({
  jobId,
  recipients,
  onRemove,
  name,
  pending,
  onCancel,
  onConfirm,
  onToast,
}: DisqualifyDialogProps): ReactElement {
  const [step, setStep] = useState<'reason' | 'email'>('reason')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [notify, setNotify] = useState(true)
  const [email, setEmail] = useState<EmailText>({ subject: '', body: '' })
  const shared = useSharedVariables(jobId)
  const dataFor = (person: string) => ({ ...shared, ...nameVariables(person) })
  const checks = recipients.map((person) => dataFor(person.name))
  const group = recipients.length > 1
  const needsNote = reasonNeedsNote(reason)
  const noteMissing = needsNote && !note.trim()
  // Not in Figma (the user's call, 30 Dec): the button is never off for a
  // missing answer; pressing it says what's missing and goes there.
  const [tried, setTried] = useState(false)
  const reasonBox = useRef<HTMLDivElement>(null)
  const noteBox = useRef<HTMLDivElement>(null)

  function next(): void {
    if (!reason || noteMissing) {
      setTried(true)
      if (!reason) reasonBox.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus()
      else noteBox.current?.querySelector('textarea')?.focus()
      return
    }
    if (notify) setStep('email')
    else confirm()
  }

  function confirm(draft?: EmailDraft): void {
    rememberReason(reason)
    onConfirm({
      reason,
      note: disqualifyNote(note),
      sendEmail: draft !== undefined,
      messages:
        draft &&
        new Map(
          recipients.map((person) => [
            person.id,
            {
              ...filledEmail(draft, dataFor(person.name)),
              signature_html: draft.signatureHtml,
            },
          ]),
        ),
    })
  }

  // Each step is its own dialog (the key), so focus starts in it.
  if (step === 'email') {
    return (
      <Modal
        key="email"
        open
        title="Disqualification email"
        onClose={onCancel}
        width={661}
        gap={24}
      >
        <p className="text-body-s leading-19_5 font-medium text-trim-cap-lines text-text-secondary">
          Reason: {REASON_OPTIONS.find((option) => option.value === reason)?.label ?? reason}
        </p>
        <ComposerWindow
          jobId={jobId}
          recipients={recipients.map((person) => person.name)}
          onRemoveRecipient={onRemove && ((index) => onRemove(recipients[index]!.id))}
          data={group ? { ...shared, ...NAME_LABELS } : checks[0]!}
          subjectData={group ? shared : undefined}
          checks={checks}
          surface="plain"
          value={email}
          onValueChange={setEmail}
          sending={pending}
          sendLabel="Disqualify & send"
          onBack={() => setStep('reason')}
          onToast={onToast}
          onSend={confirm}
        />
      </Modal>
    )
  }

  return (
    <Modal
      key="reason"
      open
      // Figma's two spaces before the name.
      title={`Disqualification Reason\u00a0 ${name}`}
      icon={<DashboardIcon name="minus-circle-solid" size={14} />}
      onClose={onCancel}
      width={500}
      gap={24}
    >
      <div ref={reasonBox}>
        <InputSelection
          label="Disqualify candidate"
          placeholder="Select a reason"
          listSearchPlaceholder="Search"
          listSearchLabel="Search a reason"
          // Figma's list is 222px here: it ends just above the buttons.
          listMaxHeight={180}
          options={REASON_OPTIONS}
          value={reason}
          errorText={tried && !reason ? 'Select a reason' : undefined}
          onChange={(picked) => {
            setReason(typeof picked === 'string' ? picked : '')
            // "Other" asks for its note only once the button is pressed again.
            setTried(false)
          }}
        />
      </div>
      <div ref={noteBox}>
        <NoteField value={note} onChange={setNote} required={needsNote} showMissing={tried} />
      </div>
      <div
        role="radiogroup"
        aria-labelledby="notify-candidate"
        className="flex flex-col gap-[10px]"
      >
        <p
          id="notify-candidate"
          className="text-body-s leading-19_5 font-medium text-trim-cap text-text-secondary"
        >
          Notify candidate
        </p>
        <RadioButton
          name="notify-candidate"
          label="Send email"
          checked={notify}
          onChange={() => setNotify(true)}
        />
        <RadioButton
          name="notify-candidate"
          label="Don’t notify"
          checked={!notify}
          onChange={() => setNotify(false)}
        />
      </div>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          disabled={pending}
          loading={pending}
          onClick={next}
        >
          {notify ? 'Review email' : 'Disqualify'}
        </Button>
      </ModalActions>
    </Modal>
  )
}

export { DisqualifyDialog, NoteField }
export type { DisqualifyDecision, DisqualifyDialogProps }
