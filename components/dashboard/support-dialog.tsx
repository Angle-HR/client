'use client'

import { useRef, useState, type FormEvent, type ReactNode } from 'react'

import { Button, MaskIcon, Modal, Textarea } from '@/components/ui'
import { openMail } from '@/components/unsaved-changes'
import { buildFeedbackMailto } from '@/lib/feedback'

interface SupportDialogProps {
  open: boolean
  onClose: () => void
  /**
   * `false` where Send and Back are the only ways out: over the inactive-company
   * block, whose note says "send and go back no exit" (6132:42231). Figma still
   * draws a close button there (6132:38859); the note wins.
   */
  dismissible?: boolean
  /** Told whether a message is waiting in the box. */
  onDraftChange?: (drafted: boolean) => void
  /** After Send, instead of `onClose`. */
  onSent?: () => void
}

/**
 * Figma's Support pop-up (6132:38843, dialog 6132:38859): a 584px modal titled
 * "Support" with a "How can we help?" box, focused when it opens, then Back
 * and Send.
 *
 * Not in Figma:
 * - Send stays off until something's typed.
 * - There's no support API yet, so Send opens the person's email app with the
 *   message written out to support, as "Send us feedback" does, then closes.
 * - Back or Close keeps what was typed, for the next time it opens.
 */
function SupportDialog({
  open,
  onClose,
  dismissible = true,
  onDraftChange,
  onSent = onClose,
}: SupportDialogProps): ReactNode {
  const [message, setMessage] = useState('')
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  function write(text: string): void {
    setMessage(text)
    onDraftChange?.(text.trim() !== '')
  }

  function send(event: FormEvent): void {
    event.preventDefault()
    if (!message.trim()) return
    openMail(buildFeedbackMailto({ subject: 'Open HR support', message }))
    write('')
    onSent()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={dismissible}
      title="Support"
      icon={<MaskIcon src="/dashboard/icons/chat-bubble-left-right-solid.svg" size={14} />}
      width={584}
      initialFocus={fieldRef}
    >
      {/* `contents`, so the box and the buttons sit in the card's 28px column. */}
      <form onSubmit={send} className="contents">
        <Textarea
          ref={fieldRef}
          label="How can we help?"
          showHelper={false}
          value={message}
          onChange={(event) => write(event.target.value)}
        />
        <div className="flex items-center gap-[10px]">
          <Button type="button" variant="primary" accent="default" size="md" onClick={onClose}>
            Back
          </Button>
          <Button
            type="submit"
            variant="primary"
            accent="blue"
            size="md"
            disabled={!message.trim()}
            iconSuffix={<MaskIcon src="/dashboard/icons/arrow-right-circle-solid.svg" size={14} />}
          >
            Send
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export { SupportDialog }
export type { SupportDialogProps }
