'use client'

import { createContext, useRef, type ReactElement, type ReactNode, type RefObject } from 'react'

import { Modal } from '@/components/ui'

/** The composer inside an EmailDialog puts this on its Subject, where focus starts. */
const EmailSubjectContext = createContext<RefObject<HTMLInputElement | null> | undefined>(undefined)

/**
 * The dialog an email with a reason is written in: disqualifying, its preview,
 * a follow-up, a scheduled one, a withdrawn contract. Figma 11311:250454, as
 * its padding was changed on 30 Dec: 8px round the card and 12px between its
 * rows, so the reason starts where From, To and the subject do. The booking
 * mail has no reason and 10px round the card (12289:175173). The follow-up
 * (11311:253122) has 10px too, 24px under its reason, and the reason 10px left
 * of From and To.
 *
 * Not in Figma: Subject has the caret when it opens (the user's call, 30 Dec).
 */
function EmailDialog({
  title,
  icon,
  reason,
  padding = 8,
  followUp = false,
  onClose,
  children,
}: {
  title: string
  icon?: ReactNode
  /** In words; no line without it. */
  reason?: string
  padding?: 8 | 10
  /** The follow-up's spacing. */
  followUp?: boolean
  onClose: () => void
  children: ReactNode
}): ReactElement {
  const subject = useRef<HTMLInputElement>(null)
  return (
    <Modal
      open
      title={title}
      icon={icon}
      onClose={onClose}
      width={661}
      gap={followUp ? 24 : 12}
      padding={followUp ? 10 : padding}
      initialFocus={subject}
    >
      {reason ? (
        <div className={followUp ? '' : 'px-[10px] pt-[16px] pb-[10px]'}>
          <p className="text-body-s leading-19_5 font-medium text-trim-cap-lines text-text-secondary">
            Reason: {reason}
          </p>
        </div>
      ) : null}
      <EmailSubjectContext value={subject}>{children}</EmailSubjectContext>
    </Modal>
  )
}

export { EmailDialog, EmailSubjectContext }
