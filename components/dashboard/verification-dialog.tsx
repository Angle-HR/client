'use client'

import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { IconButton } from '@/components/ui/button/icon-button'
import { DualSpinner } from '@/components/ui/icons/dual-spinner'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import { useFocusTrap } from '@/components/ui/shared/use-focus-trap'
import { Overlay } from '@/components/ui/sidebar/overlay'

/**
 * What "Verification in progress" in the sidebar opens, from Figma's
 * Business Verification section (frame 6138:43200, dialog 6138:44126): a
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
}

function VerificationDialog({ open, onClose }: VerificationDialogProps): ReactNode {
  const titleId = useId()
  const noteId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  useFocusTrap(panelRef, open)
  useDismiss(open, { outsidePress: false, onDismiss: onClose })

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-[16px]">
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
          <LoaderTile />
          <h2
            id={titleId}
            className="text-body-m leading-21 font-semibold whitespace-nowrap text-trim-cap text-text-primary"
          >
            Verification in progress
          </h2>
          <p
            id={noteId}
            className="w-full text-body-s leading-19_5 text-trim-cap-lines text-text-secondary"
          >
            {"We're reviewing your details and will follow up shortly."}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/**
 * Figma's 44px frame (6138:44130): a 29.59px square with 6px corners outlined
 * at 0.5px in text/Secondary, dashed 1.4px on and 1.4px off, centred stroke
 * (an SVG stroke, since a CSS border sits inside, rounds to whole pixels and
 * can't set its dash lengths), and the 17px dual spinner centred on it.
 */
function LoaderTile(): ReactNode {
  return (
    <span className="relative size-[44px] shrink-0" aria-hidden="true">
      <svg
        viewBox="0 0 44 44"
        fill="none"
        className="absolute inset-0 size-full text-text-secondary"
      >
        <rect
          x="7.205"
          y="7.205"
          width="29.59"
          height="29.59"
          rx="6"
          stroke="currentColor"
          strokeWidth="0.5"
          strokeDasharray="1.4 1.4"
        />
      </svg>
      <span className="absolute top-[13.5px] left-[13.5px] size-[17px] text-text-primary">
        <DualSpinner className="size-full" />
      </span>
    </span>
  )
}

export { VerificationDialog }
export type { VerificationDialogProps }
