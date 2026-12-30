'use client'

import { useCallback, useRef, useState, type ReactElement } from 'react'

import { EmailComposer } from '@/components/applications/email-composer'
import { StageAvatar } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor } from '@/components/jobs/floating'
import { Button, Checkbox, ListItemDefault, Modal } from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { formatDate } from '@/lib/dates'

import type { AnchorRect } from '@/components/jobs/floating'
import type { JobToastState } from '@/components/jobs/job-toast'
import type { Message } from '@/lib/applications/communications'
import type { PipelineStage } from '@/lib/applications/pipeline'

const WIDTH = 174
// Figma: 4px under the button (11311:252303).
const GAP = 4

/** How far apart the server may write a decision and its email. */
const SAME_MOMENT = 60_000

/**
 * The rejection email still waiting to go: scheduled with the decision or
 * since. One scheduled before it is about something else.
 */
function waitingRejection(
  messages: ReadonlyArray<Message>,
  decidedAt: string | undefined,
): Message | undefined {
  const decided = Date.parse(decidedAt ?? '')
  return messages.find(
    (message) =>
      message.status === 'scheduled' &&
      (Number.isNaN(decided) || Date.parse(message.createdAt) >= decided - SAME_MOMENT),
  )
}

/** Where a disqualified candidate can go back to: Figma's order has Applied last, and no Hired. */
function reengageStages(stages: ReadonlyArray<PipelineStage>): PipelineStage[] {
  const open = stages.filter((stage) => stage.kind !== 'disqualified' && stage.kind !== 'hired')
  return [
    ...open.filter((stage) => stage.kind !== 'applied'),
    ...open.filter((stage) => stage.kind === 'applied'),
  ]
}

interface ReengageChoice {
  /** The scheduled rejection email to stop. */
  cancelEmailId?: string
  /** Write to them once they are back. */
  followUp: boolean
}

interface ReengageMenuProps {
  /** The candidate's first name. */
  name: string
  stages: ReadonlyArray<PipelineStage>
  /** Their rejection email, while it hasn't gone. */
  waiting: Message | undefined
  /** When they were disqualified. */
  decidedAt: string | undefined
  disabled: boolean
  onPick: (stage: PipelineStage, choice: ReengageChoice) => void
}

/**
 * Re-engage, on a disqualified candidate: the stages to move them back to, and
 * what happens with the email. Figma 11311:252303 while the rejection email
 * hasn't gone (Cancel scheduled email), 11311:252583 once it has (Send
 * follow-up email). Both start ticked.
 */
function ReengageMenu({
  name,
  stages,
  waiting,
  decidedAt,
  disabled,
  onPick,
}: ReengageMenuProps): ReactElement {
  const trigger = useRef<HTMLButtonElement>(null)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const [ticked, setTicked] = useState(true)
  const close = useCallback(() => setAnchor(null), [])
  const date = decidedAt ? formatDate(decidedAt) : ''

  return (
    <>
      <Button
        ref={trigger}
        variant="secondary"
        accent="blue"
        size="sm"
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        disabled={disabled}
        iconSuffix={<DashboardIcon name="chevron-down-solid" size={14} />}
        onClick={(event) => {
          if (anchor) return close()
          setTicked(true)
          setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))
        }}
      >
        Re-engage
      </Button>
      {anchor ? (
        <Floating
          anchor={anchor}
          place={(size) => ({
            top: anchor.bottom + GAP,
            left: clampLeft(anchor.right - size.width, size.width),
          })}
          inside={[trigger]}
          returnFocus={() => trigger.current}
          onClose={close}
        >
          <FloatingInput
            width={WIDTH}
            listProps={{ 'aria-label': 'Move back to' }}
            footer={
              <FloatingInputSection title="Email">
                <li className="flex">
                  <Checkbox
                    size={11}
                    label={waiting ? 'Cancel scheduled email' : 'Send follow-up email.'}
                    checked={ticked}
                    onChange={(event) => setTicked(event.target.checked)}
                  />
                </li>
                {!waiting && date ? (
                  <li className="p-[6px] text-caption-m leading-[18px] text-trim-cap-lines text-text-tertiary italic">
                    {name} was disqualified on {date}.
                  </li>
                ) : null}
              </FloatingInputSection>
            }
          >
            {/* Figma has no room between the last stage and the line here. */}
            <FloatingInputSection title="Move back to" border className="!pb-0">
              {reengageStages(stages).map((stage) => (
                <ListItemDefault
                  key={stage.id}
                  size={24}
                  // Figma has the older phone for Interview; the app uses the calendar everywhere.
                  icon={<StageAvatar kind={stage.kind} />}
                  iconSize={14}
                  mainText={stage.name}
                  onClick={() => {
                    close()
                    onPick(stage, {
                      cancelEmailId: ticked ? waiting?.id : undefined,
                      followUp: ticked && !waiting,
                    })
                  }}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

/**
 * Figma 11311:252853, "Follow up email": opens once they have moved, so
 * closing it, or Back, leaves them where they are now with nothing sent.
 */
function FollowUpDialog({
  jobId,
  appId,
  candidateName,
  reason,
  withCcAndBcc,
  onSent,
  onClose,
  onToast,
}: {
  jobId: string
  appId: string
  candidateName: string
  /** Why they were disqualified, in words; empty when it isn't known. */
  reason: string
  withCcAndBcc: boolean
  onSent: () => void
  onClose: () => void
  onToast: (toast: Omit<JobToastState, 'id'>) => void
}): ReactElement {
  return (
    <Modal open title="Follow up email" onClose={onClose} width={661} gap={24}>
      {reason ? (
        <p className="text-body-s leading-19_5 font-medium text-trim-cap-lines text-text-secondary">
          Reason: {reason}
        </p>
      ) : null}
      <EmailComposer
        jobId={jobId}
        appId={appId}
        candidateName={candidateName}
        withCcAndBcc={withCcAndBcc}
        surface="plain"
        sendLabel="Send follow-up mail"
        onBack={onClose}
        onSent={onSent}
        onToast={onToast}
      />
    </Modal>
  )
}

export { FollowUpDialog, ReengageMenu, reengageStages, waitingRejection }
export type { ReengageChoice }
