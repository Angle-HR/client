'use client'

import { useMemo, useState, type ReactElement, type ReactNode } from 'react'

import { NoteField } from '@/components/applications/disqualify-dialog'
import {
  ComposerWindow,
  filledEmail,
  nameVariables,
  useSharedVariables,
  type EmailDraft,
  type EmailText,
} from '@/components/applications/email-composer'
import { EmailDialog } from '@/components/applications/email-dialog'
import { STAGE_GLYPH } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Checkbox, InputSelection, Modal, ModalActions, RadioButton } from '@/components/ui'
import { WITHDRAW_REASONS, type MoveBackQuestions } from '@/lib/applications/move-checks'
import { firstName } from '@/lib/applications/stages'
import { formatInterviewStart } from '@/lib/applications/time'
import { useMailbox } from '@/lib/queries'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { Message, MessageBody } from '@/lib/applications/communications'
import type { PipelineStage } from '@/lib/applications/pipeline'

/** The one paragraph every one of these dialogs starts with. */
function Question({ children }: { children: ReactNode }): ReactElement {
  return (
    <p className="text-body-s leading-19_5 font-medium text-trim-cap-lines text-text-secondary">
      {children}
    </p>
  )
}

function StageIcon({ stage }: { stage: PipelineStage }): ReactElement {
  // Figma: the bolt for Shortlisted and the calendar for Interview, so the stage's own.
  return <DashboardIcon name={STAGE_GLYPH[stage.kind].icon} size={14} />
}

/** Cancel (or its stand-in) and the blue button. */
function Actions({
  cancel,
  onCancel,
  confirm,
  onConfirm,
  disabled = false,
  pending = false,
}: {
  cancel: string
  onCancel: () => void
  confirm: string
  onConfirm: () => void
  disabled?: boolean
  pending?: boolean
}): ReactElement {
  return (
    <ModalActions>
      <Button variant="primary" accent="default" size="md" disabled={pending} onClick={onCancel}>
        {cancel}
      </Button>
      <Button
        variant="primary"
        accent="blue"
        size="md"
        disabled={disabled || pending}
        loading={pending}
        onClick={onConfirm}
      >
        {confirm}
      </Button>
    </ModalActions>
  )
}

/** Moving on to Interview: send the invite now, or later (Figma 11747:1030208). */
function InterviewInviteDialog({
  name,
  stage,
  onChoose,
  onClose,
}: {
  /** The candidate's first name. */
  name: string
  stage: PipelineStage
  onChoose: (choice: { send: boolean; dontAsk: boolean }) => void
  onClose: () => void
}): ReactElement {
  // Figma's frame has it ticked. It starts clear here, or the first move would switch the question off.
  const [dontAsk, setDontAsk] = useState(false)
  return (
    <Modal
      open
      title={`Move ${name} to ${stage.name}`}
      icon={<StageIcon stage={stage} />}
      onClose={onClose}
    >
      <div className="flex flex-col items-start gap-[20px]">
        <Question>
          Send {name} an interview invite now, or send it later from their profile.
        </Question>
        <Checkbox
          size={11}
          label="Don't ask again for this job"
          checked={dontAsk}
          onChange={(event) => setDontAsk(event.target.checked)}
        />
      </div>
      <Actions
        cancel="Move without sending"
        onCancel={() => onChoose({ send: false, dontAsk })}
        confirm="Send invite"
        onConfirm={() => onChoose({ send: true, dontAsk })}
      />
    </Modal>
  )
}

interface MoveBackDecision {
  /** Withdraws the offer, and tells the candidate in this email. */
  withdraw?: { offerId: string; reason: string; note: string; email: MessageBody }
  /** Cancels these interviews and tells the candidate. */
  cancelInterviews: string[]
  /** Written to a disqualified candidate once they are back. */
  email?: MessageBody
  /** Their rejection email, scheduled and not gone: stopped once they are back. */
  cancelEmail?: Message
  /** Let their rejection email go out all the same. */
  keepEmail?: boolean
}

type Step =
  | 'restore'
  | 'restore-email'
  | 'offer-draft'
  | 'offer-sent'
  | 'withdraw'
  | 'withdraw-email'
  | 'interview'

/**
 * Not Figma's text: its frame (11565:260681) has the rejection email, under
 * "Interview Invitation". It can be edited before it goes.
 */
const WITHDRAWAL_EMAIL: EmailText = {
  subject: 'An update on your offer',
  body: `Hi {{first_name}},

We're writing to let you know that we have withdrawn the offer we sent you for the {{job_title}} role at {{company_name}}. The link to it no longer works.

Best,
{{sender_name}}`,
}

/**
 * Moving someone back: one question at a time about what was already sent
 * (Figma 11747:1029563, 1029619, 1029675, 1029731). Nothing happens until the
 * last is answered, so closing it part way changes nothing.
 */
function MoveBackDialog({
  jobId,
  candidateName,
  stage,
  restore = false,
  questions,
  onConfirm,
  onToast,
  onClose,
}: {
  jobId: string
  candidateName: string
  stage: PipelineStage
  /** They were disqualified. */
  restore?: boolean
  questions: MoveBackQuestions
  onConfirm: (decision: MoveBackDecision) => void
  onToast: (toast: Omit<JobToastState, 'id'>) => void
  onClose: () => void
}): ReactElement | null {
  const { offer, interviews } = questions
  const name = firstName(candidateName)
  const [step, setStep] = useState<Step>(() => {
    if (restore) return 'restore'
    if (offer) return offer.status === 'draft' ? 'offer-draft' : 'offer-sent'
    return 'interview'
  })
  const [notify, setNotify] = useState(false)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [withdraw, setWithdraw] = useState<MoveBackDecision['withdraw']>()
  // What was written, so Back and forth keeps it.
  const [draft, setDraft] = useState<EmailText>(
    restore ? { subject: '', body: '' } : WITHDRAWAL_EMAIL,
  )
  const mailbox = useMailbox()
  const withCcAndBcc = Boolean(mailbox.data?.canEmail)
  const shared = useSharedVariables(jobId)
  const data = useMemo(
    () => ({ ...shared, ...nameVariables(candidateName) }),
    [shared, candidateName],
  )

  const title = `Move ${name} back to ${stage.name}`
  const icon = <StageIcon stage={stage} />

  /** The offer is settled: on to a booked interview, or done. */
  function afterOffer(next?: MoveBackDecision['withdraw']): void {
    setWithdraw(next)
    if (interviews.length > 0) setStep('interview')
    else onConfirm({ withdraw: next, cancelInterviews: [] })
  }

  function message(email: EmailDraft): MessageBody {
    return {
      ...filledEmail(email, data),
      signature_html: email.signatureHtml,
      cc: withCcAndBcc && email.cc.length ? email.cc : undefined,
      bcc: withCcAndBcc && email.bcc.length ? email.bcc : undefined,
    }
  }

  // Each step is its own dialog (the key), so focus starts in it.
  switch (step) {
    case 'restore':
      return (
        <Modal key={step} open title={title} icon={icon} onClose={onClose} gap={32}>
          <Question>
            {name} has been disqualified. Do you want to move them back to {stage.name}?
          </Question>
          <div
            role="radiogroup"
            aria-label="Tell the candidate"
            className="flex flex-col gap-[3px]"
          >
            <RadioButton
              name="restore-notify"
              label="Send email"
              checked={notify}
              onChange={() => setNotify(true)}
            />
            <RadioButton
              name="restore-notify"
              label="Don’t notify"
              checked={!notify}
              onChange={() => setNotify(false)}
            />
          </div>
          <Actions
            cancel="Cancel"
            onCancel={onClose}
            confirm={notify ? 'Draft mail' : 'Move'}
            onConfirm={() =>
              notify ? setStep('restore-email') : onConfirm({ cancelInterviews: [] })
            }
          />
        </Modal>
      )
    case 'restore-email':
      return (
        // Figma copied the disqualification email here (11747:1029849), down to
        // its title and "Disqualify & send"; this one says what it does.
        <Modal key={step} open title={title} icon={icon} onClose={onClose} width={661}>
          <ComposerWindow
            jobId={jobId}
            recipients={[candidateName]}
            data={data}
            withCcAndBcc={withCcAndBcc}
            surface="plain"
            value={draft}
            onValueChange={setDraft}
            sendLabel="Move & send"
            onBack={() => setStep('restore')}
            onToast={onToast}
            onSend={(email) => onConfirm({ cancelInterviews: [], email: message(email) })}
          />
        </Modal>
      )
    case 'offer-draft':
      return (
        <Modal key={step} open title={title} icon={icon} onClose={onClose}>
          <Question>
            An offer has been drafted for this candidate. Do you still want to move them to{' '}
            {stage.name}?
          </Question>
          <Actions
            cancel="Cancel"
            onCancel={onClose}
            confirm="Move"
            onConfirm={() => afterOffer()}
          />
        </Modal>
      )
    case 'offer-sent':
      return (
        <Modal key={step} open title={title} icon={icon} onClose={onClose}>
          <Question>
            An offer has been sent to this candidate. To move them to {stage.name}, you have to
            withdraw it.
          </Question>
          <Actions
            cancel="Cancel"
            onCancel={onClose}
            confirm="Withdraw offer"
            onConfirm={() => setStep('withdraw')}
          />
        </Modal>
      )
    case 'withdraw':
      return (
        <Modal
          key={step}
          open
          title="Withdraw contract"
          icon={<DashboardIcon name="minus-circle-solid" size={14} />}
          onClose={onClose}
          width={500}
          gap={24}
        >
          <InputSelection
            label="Reason"
            placeholder="Select a reason"
            options={WITHDRAW_REASONS.map((item) => ({ value: item, label: item }))}
            value={reason}
            onChange={(next) => setReason(typeof next === 'string' ? next : '')}
          />
          <NoteField value={note} onChange={setNote} required={false} />
          <Actions
            cancel="Cancel"
            onCancel={onClose}
            confirm="Send withdrawal email"
            disabled={!reason}
            onConfirm={() => setStep('withdraw-email')}
          />
        </Modal>
      )
    case 'withdraw-email':
      return (
        <EmailDialog title="Contract withdrawal email" reason={reason} onClose={onClose}>
          <ComposerWindow
            jobId={jobId}
            recipients={[candidateName]}
            data={data}
            withCcAndBcc={withCcAndBcc}
            surface="plain"
            value={draft}
            onValueChange={setDraft}
            sendLabel="Send"
            onBack={() => setStep('withdraw')}
            onToast={onToast}
            onSend={(email) =>
              offer && afterOffer({ offerId: offer.id, reason, note, email: message(email) })
            }
          />
        </EmailDialog>
      )
    case 'interview': {
      const next = interviews[0]
      if (!next) return null
      const when = formatInterviewStart(next.startsAt, next.timezone)
      return (
        <Modal key={step} open title={title} icon={icon} onClose={onClose}>
          <Question>
            {interviews.length === 1
              ? `${name} has an interview on ${when}. Cancel it, or keep it booked?`
              : // Not in Figma: several booked.
                `${name} has ${interviews.length} interviews booked, the next on ${when}. Cancel them, or keep them booked?`}
          </Question>
          <Actions
            cancel={interviews.length === 1 ? 'Keep it' : 'Keep them'}
            onCancel={() => onConfirm({ withdraw, cancelInterviews: [] })}
            confirm="Cancel and notify"
            onConfirm={() =>
              onConfirm({ withdraw, cancelInterviews: interviews.map((item) => item.id) })
            }
          />
        </Modal>
      )
    }
  }
}

export { InterviewInviteDialog, MoveBackDialog }
export type { MoveBackDecision }
