'use client'

import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { IconButton } from '@/components/ui/button/icon-button'
import { DualSpinner } from '@/components/ui/icons/dual-spinner'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { useDialogMotion } from '@/components/ui/shared/use-dialog-motion'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import { useFocusTrap } from '@/components/ui/shared/use-focus-trap'
import { Overlay } from '@/components/ui/sidebar/overlay'

/**
 * The two notes about a check that is under way, from Figma's Business
 * Verification section: what "Verification in progress" in the sidebar opens
 * (frame 6138:43200, dialog 6138:44126), and "Account Re-Verification
 * submitted" after the form (6127:31368), which is the same card with a
 * shield for the loader. A
 * 584 × 362 card on bg/primary with 12px corners, a close button in a 44 × 42
 * corner frame, and a 291px column centred in it: the loader in its outlined
 * square, the title, then the note, 16px apart. The scrim is Figma's overlay,
 * 25% black.
 *
 * Not the Modal: Figma's modals have a title bar and a white inner card, and
 * this one has neither. It shares the Modal's behaviour, which is also not in
 * Figma: Escape and the scrim close it, focus moves in, stays in, and goes
 * back to the button on close.
 */

interface VerificationDialogProps {
  open: boolean
  onClose: () => void
  /** `submitted` follows a re-verification, `first-submitted` a first one (Not in Figma, which only has the other). */
  note?: VerificationNote
}

type VerificationNote = 'in-progress' | 'submitted' | 'first-submitted'

const RECEIVED = "We've received your updated details. We'll review them and follow up shortly."
const NOTES: Record<VerificationNote, { title: string; text: string }> = {
  'in-progress': {
    title: 'Verification in progress',
    text: "We're reviewing your details and will follow up shortly.",
  },
  submitted: { title: 'Account Re-Verification submitted', text: RECEIVED },
  'first-submitted': {
    title: 'Account Verification submitted',
    text: "We've received your details. We'll review them and follow up shortly.",
  },
}

function VerificationDialog({
  open,
  onClose,
  note = 'in-progress',
}: VerificationDialogProps): ReactNode {
  const titleId = useId()
  const noteId = useId()
  const layerRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  useDialogMotion(layerRef, panelRef, open)
  useFocusTrap(panelRef, open)
  useDismiss(open, { outsidePress: false, onDismiss: onClose })

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div ref={layerRef} className="fixed inset-0 z-50 flex items-center justify-center p-[16px]">
      <Overlay onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={noteId}
        tabIndex={-1}
        className="relative z-50 flex h-[362px] w-[584px] max-w-full items-center justify-center rounded-lg-12 bg-bg-primary px-[16px] outline-none"
      >
        {/* Figma: a 44 × 42 frame in the top-right corner, 10px each side of a
            24px tertiary IconButton with the 14px x-mark. */}
        <span className="absolute top-0 right-0 flex h-[42px] items-center px-[10px]">
          <IconButton
            variant="tertiary"
            size="sm"
            aria-label="Close"
            onClick={onClose}
            icon={<MaskIcon src="/dashboard/icons/x-mark-solid.svg" size={14} />}
          />
        </span>

        <div className="flex w-[291px] max-w-full flex-col items-center gap-[16px] text-center">
          <OutlinedTile>
            {note === 'in-progress' ? (
              <DualSpinner className="size-full" />
            ) : (
              <MaskIcon src="/dashboard/icons/shield-check-solid.svg" size={17} />
            )}
          </OutlinedTile>
          <h2
            id={titleId}
            className="text-body-m leading-21 font-semibold whitespace-nowrap text-trim-cap text-text-primary"
          >
            {NOTES[note].title}
          </h2>
          <p
            id={noteId}
            className="w-full text-body-s leading-19_5 text-trim-cap-lines text-text-secondary"
          >
            {NOTES[note].text}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/**
 * The loader square's dashes. Figma dashes it 1.4px on and 1.4px off, but that
 * doesn't divide the 108.06px outline evenly, so the browser ran the last dash
 * into the first at the top left. Instead the outline is cut into exactly 40
 * dashes and 40 gaps of 1.3507px, 10 to a side, with a dash on the middle of
 * every side and every corner, so all four look the same.
 *
 * The lengths are in pixels, not pathLength: Chrome sizes pathLength dashes
 * from a rougher length for the arcs (107.1px), which threw the last dashes
 * off by almost a pixel.
 */
const OUTLINE_LENGTH = 4 * (29.59 - 2 * 6) + 2 * Math.PI * 6
const DASH = +(OUTLINE_LENGTH / 80).toFixed(4)

/**
 * The 29.59px square at 7.205px with 6px corners, drawn clockwise from the
 * middle of the gap just right of the top's middle dash. Starting in a gap (a
 * dashoffset of one and a half dashes) means a rounding error can only narrow
 * or widen that one gap; it can never split a dash.
 */
const OUTLINE_PATH =
  `M${+(22 + DASH).toFixed(4)} 7.205H30.795A6 6 0 0 1 36.795 13.205V30.795` +
  'A6 6 0 0 1 30.795 36.795H13.205A6 6 0 0 1 7.205 30.795V13.205' +
  'A6 6 0 0 1 13.205 7.205Z'

/**
 * Figma's 44px frame (6138:44130): a 29.59px square with 6px corners outlined
 * at 0.5px, dashed, centred stroke (an SVG stroke, since a CSS border sits
 * inside, rounds to whole pixels and can't set its dash lengths), and the 17px
 * dual spinner, or the shield (6127:31368), centred on it. Not in Figma, whose outline is text/Secondary:
 * it is text/Tetiary (the designer, 16 Dec 2026).
 */
function OutlinedTile({ children }: { children: ReactNode }): ReactNode {
  return (
    <span className="relative size-[44px] shrink-0" aria-hidden="true">
      <svg
        viewBox="0 0 44 44"
        fill="none"
        className="absolute inset-0 size-full text-text-tertiary"
      >
        <path
          d={OUTLINE_PATH}
          stroke="currentColor"
          strokeWidth="0.5"
          strokeDasharray={`${DASH} ${DASH}`}
          strokeDashoffset={+(DASH * 1.5).toFixed(4)}
        />
      </svg>
      <span className="absolute top-[13.5px] left-[13.5px] size-[17px] text-text-primary">
        {children}
      </span>
    </span>
  )
}

export { VerificationDialog }
export type { VerificationDialogProps, VerificationNote }
