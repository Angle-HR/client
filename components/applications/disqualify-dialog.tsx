'use client'

import { useState, type ReactElement } from 'react'

import {
  ComposerWindow,
  NAME_LABELS,
  filledEmail,
  nameVariables,
  textBlocked,
  useSharedVariables,
  type EmailText,
} from '@/components/applications/email-composer'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, InputSelection, Modal, ModalActions, RadioButton, Textarea } from '@/components/ui'
import { reasonNeedsNote, type DisqualifyReason } from '@/lib/applications/pipeline'
import { disqualifyNote } from '@/lib/applications/stages'

import type { SelectOption } from '@/components/ui'
import type { MessageBody } from '@/lib/applications/communications'

/** The reasons as the select lists them: the server's list, by code. */
function reasonOptions(reasons: ReadonlyArray<DisqualifyReason>): SelectOption[] {
  return reasons.map((reason) => ({ value: reason.code, label: reason.label }))
}

interface ReasonFieldProps {
  /** The reason's code. */
  value: string
  reasons: ReadonlyArray<DisqualifyReason>
  onChange: (reason: string) => void
  /** Helper copy under the picker, as the dialog's design draws it. */
  helperText?: string
}

/** The reason picker: a list with a search box at its top. */
function ReasonField({ value, reasons, onChange, helperText }: ReasonFieldProps): ReactElement {
  return (
    <InputSelection
      label="Disqualify candidate"
      placeholder="Select a reason"
      listSearchPlaceholder="Search a reason"
      helperText={helperText}
      options={reasonOptions(reasons)}
      value={value}
      onChange={(next) => onChange(typeof next === 'string' ? next : '')}
    />
  )
}

interface NoteFieldProps {
  value: string
  onChange: (note: string) => void
  /** "Other (requires a note)" makes the note required (12, 13). */
  required: boolean
  /** Without its label, as the panel's Disqualify menu draws it (Figma 11311:254553). */
  bare?: boolean
}

/** The private note, with its helper copy and the error when a required note is empty. */
function NoteField({ value, onChange, required, bare = false }: NoteFieldProps): ReactElement {
  const missing = required && !value.trim()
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
  /** Unticked "Send email": no email at all. */
  sendEmail?: boolean
}

type Notify = 'standard' | 'own'

/**
 * "Notify candidate": the company's standard email goes unless it turned status
 * emails off (a setting, so shown read-only), or the person writes their own,
 * which goes instead of it.
 */
function NotifyChoice({
  sendEmails,
  value,
  onChange,
}: {
  sendEmails: boolean | undefined
  value: Notify
  onChange: (value: Notify) => void
}): ReactElement {
  return (
    <div className="flex flex-col gap-[10px]">
      <p className="text-body-s leading-19_5 font-medium text-text-secondary">Notify candidate:</p>
      <RadioButton
        name="notify-candidate"
        label={sendEmails === false ? 'Standard email (turned off in settings)' : 'Standard email'}
        checked={value === 'standard'}
        disabled={sendEmails === false}
        onChange={() => onChange('standard')}
      />
      <RadioButton
        name="notify-candidate"
        label="Write my own email"
        checked={value === 'own'}
        onChange={() => onChange('own')}
      />
    </div>
  )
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
  reasons: ReadonlyArray<DisqualifyReason>
  sendEmails: boolean | undefined
  pending: boolean
  onCancel: () => void
  /**
   * Called with the reason's code, the optional note and, when they wrote one,
   * each candidate's own email by application.
   */
  onConfirm: (decision: DisqualifyDecision) => void
}

/**
 * Disqualify from the row menu or the Move to menu. The primary button is the
 * "Disqualify" variant: the composer behind "Review email" cannot be built.
 */
function DisqualifyDialog({
  jobId,
  recipients,
  onRemove,
  name,
  reasons,
  sendEmails,
  pending,
  onCancel,
  onConfirm,
}: DisqualifyDialogProps): ReactElement {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [notify, setNotify] = useState<Notify>('standard')
  const [email, setEmail] = useState<EmailText>({ subject: '', body: '' })
  const shared = useSharedVariables(jobId)
  const dataFor = (name: string) => ({ ...shared, ...nameVariables(name) })
  const checks = recipients.map((person) => dataFor(person.name))
  const needsNote = reasonNeedsNote(reason)
  const own = notify === 'own'
  const blocked = !reason || (needsNote && !note.trim()) || (own && textBlocked(email, checks))

  return (
    <Modal
      open
      title={`Disqualify ${name}`}
      icon={<DashboardIcon name="minus-circle-solid" size={14} />}
      onClose={onCancel}
      // Figma's popped-out composer is 544px; the card's padding makes 584 of it.
      width={own ? 584 : 500}
      gap={24}
    >
      {/* On a short window the fields scroll and the title and buttons stay:
          175px is those, the card's padding and the 16px round the dialog. The
          18px out and back in keeps the fields' edges from being cut. */}
      <div className="-mx-[18px] flex max-h-[calc(100dvh-175px)] flex-col gap-[24px] overflow-y-auto px-[18px] *:shrink-0">
        <ReasonField value={reason} reasons={reasons} onChange={setReason} />
        <NoteField value={note} onChange={setNote} required={needsNote} />
        <NotifyChoice sendEmails={sendEmails} value={notify} onChange={setNotify} />
        {own ? (
          // The designed composer, without the buttons Disqualify stands in for.
          <ComposerWindow
            jobId={jobId}
            recipients={recipients.map((person) => person.name)}
            onRemoveRecipient={onRemove && ((index) => onRemove(recipients[index]!.id))}
            data={recipients.length > 1 ? { ...shared, ...NAME_LABELS } : checks[0]!}
            subjectData={recipients.length > 1 ? shared : undefined}
            checks={checks}
            surface="card"
            value={email}
            onValueChange={setEmail}
          />
        ) : null}
      </div>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          disabled={blocked || pending}
          loading={pending}
          onClick={() =>
            onConfirm({
              reason,
              note: disqualifyNote(note),
              messages: own
                ? new Map(
                    recipients.map((person) => [
                      person.id,
                      filledEmail(email, dataFor(person.name)),
                    ]),
                  )
                : undefined,
            })
          }
        >
          Disqualify
        </Button>
      </ModalActions>
    </Modal>
  )
}

export { DisqualifyDialog, NoteField, ReasonField }
export type { DisqualifyDecision, DisqualifyDialogProps }
