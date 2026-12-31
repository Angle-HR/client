'use client'

import { useId, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { useDialogMotion } from '../shared/use-dialog-motion'
import { useDismiss } from '../shared/use-dismiss'
import { useFocusTrap } from '../shared/use-focus-trap'
import { Overlay } from '../sidebar/overlay'

import { InModalContext } from './in-modal'

interface ModalProps {
  open: boolean
  title: string
  /** 14px glyph shown before the title. */
  icon?: ReactNode
  onClose: () => void
  children: ReactNode
  /** Shell width in px, one of the widths Figma draws modals at. 400 for confirmations; wider for forms and pickers. */
  width?: ModalWidth
  /**
   * Title colour (the icon follows it): red for a destructive modal such as
   * "Delete selection", blue where the title reads as an action, such as
   * "+ Add a question".
   */
  titleAccent?: 'default' | 'red' | 'blue'
  /** Space between the card's rows. Figma uses 28 on most modals. */
  gap?: ModalGap
  /** The card's padding. Figma uses 18 on most modals. */
  padding?: ModalPadding
  /** Where focus starts when it opens, such as a form's first field. The dialog itself by default. */
  initialFocus?: RefObject<HTMLElement | null>
  /**
   * `false` leaves out the close button and ignores Escape and the scrim, for
   * a block the person can't step round ("Company Status Inactive",
   * 6091:17369). The content must then have its own way on. Yes by default.
   */
  dismissible?: boolean
}

type ModalWidth = 400 | 500 | 584 | 661 | 700 | 820
type ModalGap = 10 | 12 | 14 | 24 | 28 | 32
type ModalPadding = 8 | 10 | 18 | 20

/**
 * A centred dialog: a tinted shell (400px by default) with a 42px title bar, and the content
 * in a white card inset 3px from the shell. Figma has no Modal component; this
 * is what its ~200 modal frames share (modal.figma.ts, e.g. 7964:213223).
 *
 * Not in Figma: Escape and the scrim both close it, focus moves into the
 * dialog on open, stays in it, and returns to whatever opened it on close. It
 * fades and grows in, and out again (use-dialog-motion.ts).
 */
// All values from modal.figma.ts. Class strings are spelled out so Tailwind sees them.
const WIDTHS: Record<ModalWidth, string> = {
  400: 'w-[400px]',
  500: 'w-[500px]',
  584: 'w-[584px]',
  661: 'w-[661px]',
  700: 'w-[700px]',
  820: 'w-[820px]',
}
const GAPS: Record<ModalGap, string> = {
  10: 'gap-[10px]',
  12: 'gap-[12px]',
  14: 'gap-[14px]',
  24: 'gap-[24px]',
  28: 'gap-[28px]',
  32: 'gap-[32px]',
}
const PADDINGS: Record<ModalPadding, string> = {
  8: 'p-[8px]',
  10: 'p-[10px]',
  18: 'p-[18px]',
  20: 'p-[20px]',
}
// Figma oddity, kept: the blue title has 12px each side, the others 20px.
const TITLE_ACCENTS: Record<NonNullable<ModalProps['titleAccent']>, string> = {
  default: 'px-[20px] text-text-primary',
  red: 'px-[20px] text-text-error',
  blue: 'px-[12px] text-text-btn-blue-tertiary',
}

function Modal({
  open,
  title,
  icon,
  onClose,
  children,
  width = 400,
  titleAccent = 'default',
  gap = 28,
  padding = 18,
  initialFocus,
  dismissible = true,
}: ModalProps): ReactNode {
  const titleId = useId()
  const layerRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useDialogMotion(layerRef, panelRef, open)

  // Focus moves in, stays in, and goes back on close.
  useFocusTrap(panelRef, open, () => initialFocus?.current)

  // Escape closes it, once any menu opened inside it has closed (a menu
  // opened later takes Escape first). The overlay takes the presses outside.
  // A press in it isn't outside the menu it was opened from, which stays open.
  useDismiss(open && dismissible, {
    inside: [layerRef],
    outsidePress: false,
    onDismiss: onClose,
  })

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    // Not in Figma: a modal taller than the screen (a long form on a phone)
    // scrolls. m-auto on the panel centres it but never above the top edge.
    <div
      ref={layerRef}
      className="fixed inset-0 z-50 flex overflow-y-auto overscroll-contain p-[16px]"
    >
      <Overlay onClick={dismissible ? onClose : undefined} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative z-50 m-auto flex max-w-full flex-col rounded-lg-12 bg-bg-primary pb-[3px] outline-none ${WIDTHS[width]}`}
      >
        {/* Not in Figma: a title too long for one line wraps and the bar grows
            (12px above and below, so one line still centres in Figma's 42px). */}
        <div className="flex min-h-[42px] shrink-0 items-center justify-between">
          <h2
            id={titleId}
            className={`flex min-w-0 items-start gap-[2px] py-[12px] text-body-s leading-19_5 font-medium ${TITLE_ACCENTS[titleAccent]}`}
          >
            {icon}
            {/* Figma trims the title to cap height and centres the capitals in the bar.
                Beside the 14px icon, the first line sits centred on it. */}
            <span
              className={`min-w-0 text-trim-cap-lines [overflow-wrap:anywhere] ${icon ? 'pt-[calc((14px-0.727em)/2)]' : ''}`}
            >
              {title}
            </span>
          </h2>
          {dismissible ? (
            <span className="flex h-full items-center px-[10px]">
              <IconButton
                variant="tertiary"
                size="sm"
                aria-label="Close"
                onClick={onClose}
                icon={<MaskIcon src="/dashboard/icons/x-mark-solid.svg" size={14} />}
              />
            </span>
          ) : null}
        </div>
        <div
          className={`mx-[3px] flex flex-col rounded-lg-10 bg-bg-secondary ${GAPS[gap]} ${PADDINGS[padding]}`}
        >
          <InModalContext.Provider value>{children}</InModalContext.Provider>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** The paired Cancel / confirm row every modal ends with. */
function ModalActions({ children }: { children: ReactNode }): ReactNode {
  return <div className="flex items-center gap-[10px] pt-[6px] *:flex-1">{children}</div>
}

export { Modal, ModalActions }
export type { ModalGap, ModalPadding, ModalProps, ModalWidth }
