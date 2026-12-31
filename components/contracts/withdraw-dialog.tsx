'use client'

import { useMemo, useState, type ReactElement } from 'react'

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
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { BannerInfo, Button, InputSelection, Modal, ModalActions } from '@/components/ui'
import { WITHDRAW_REASONS } from '@/lib/applications/move-checks'
import { OTHER_REASON, SENT_WITH_ERRORS, withdrawalEmail } from '@/lib/contracts/emails'
import { useMailbox } from '@/lib/queries'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { MessageBody } from '@/lib/applications/communications'
import type { Withdrawal } from '@/lib/contracts/withdraw'

/** The email as it is sent, with its variables filled in; Cc and Bcc only from someone's own mailbox. */
function useMessage(jobId: string, candidateName: string, more: Record<string, string> = {}) {
  const withCcAndBcc = Boolean(useMailbox().data?.canEmail)
  const shared = useSharedVariables(jobId)
  const extra = JSON.stringify(more)
  const data = useMemo(
    () => ({
      ...shared,
      ...nameVariables(candidateName),
      ...(JSON.parse(extra) as Record<string, string>),
    }),
    [shared, candidateName, extra],
  )
  return {
    withCcAndBcc,
    data,
    message: (email: EmailDraft): MessageBody => ({
      ...filledEmail(email, data),
      signature_html: email.signatureHtml,
      cc: withCcAndBcc && email.cc.length ? email.cc : undefined,
      bcc: withCcAndBcc && email.bcc.length ? email.bcc : undefined,
    }),
  }
}

interface WithdrawDialogProps {
  jobId: string
  candidateName: string
  pending?: boolean
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
  /** Nothing is withdrawn until the email is sent. */
  onWithdraw: (withdrawal: Withdrawal) => void
  /** For an offer sent with errors: change it and send it again. */
  onEdit: () => void
  onClose: () => void
}

/**
 * Withdraw contract: why, then the email that tells them (Figma 11311:257445
 * and 11565:260316, with the dev note and table beside them, 11527:494118).
 * An offer sent with errors is edited and sent again instead, and Other needs
 * a note.
 */
function WithdrawDialog({
  jobId,
  candidateName,
  pending = false,
  onToast,
  onWithdraw,
  onEdit,
  onClose,
}: WithdrawDialogProps): ReactElement {
  const [writing, setWriting] = useState(false)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const [draft, setDraft] = useState<EmailText>({ subject: '', body: '' })
  const { data, message, withCcAndBcc } = useMessage(jobId, candidateName)
  const mistake = reason === SENT_WITH_ERRORS
  const needsNote = reason === OTHER_REASON

  if (writing) {
    return (
      <EmailDialog
        key="email"
        title="Contract withdrawal email"
        icon={<DashboardIcon name="envelope-solid" size={14} />}
        reason={reason}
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
          sending={pending}
          sendLabel="Send"
          onBack={() => setWriting(false)}
          onToast={onToast}
          onSend={(email) => onWithdraw({ reason, note, email: message(email) })}
        />
      </EmailDialog>
    )
  }

  return (
    <Modal
      key="reason"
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
        onChange={(next) => {
          if (typeof next !== 'string' || next === reason) return
          setReason(next)
          setTried(false)
          // Its own email; what was written for another reason would be wrong here.
          setDraft(withdrawalEmail(next))
        }}
      />
      {mistake ? (
        // Not in Figma: its words. The dev note has the rule.
        <BannerInfo
          title="You don’t need to withdraw it"
          body="Correct the contract and send it again. The link they already have opens the new version."
        />
      ) : (
        <NoteField value={note} onChange={setNote} required={needsNote} showMissing={tried} />
      )}
      <ModalActions>
        <Button variant="primary" size="md" onClick={onClose}>
          Cancel
        </Button>
        {mistake ? (
          <Button variant="primary" accent="blue" size="md" onClick={onEdit}>
            Edit and resend offer
          </Button>
        ) : (
          <Button
            variant="primary"
            accent="blue"
            size="md"
            disabled={!reason}
            onClick={() => {
              setTried(true)
              if (!needsNote || note.trim()) setWriting(true)
            }}
          >
            Send withdrawal email
          </Button>
        )}
      </ModalActions>
    </Modal>
  )
}

export { WithdrawDialog, useMessage }
