'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { TextButton } from '../button/text-button'
import { FloatingInput, FloatingInputSection } from '../floating-input'
import { MaskIcon } from '../icons/mask-icon'
import { ListItemDefault } from '../list/list-item-default'
import { useDismiss } from '../shared/use-dismiss'
import { usePresence } from '../shared/use-presence'

import { EVENT_MENU, EVENT_MOTION } from './event-row.figma'

// Grows out of the ⋮ button: its centre is 21px in from the menu's right edge.
const MENU =
  'absolute top-[27px] right-[-10px] origin-[calc(100%-21px)_0] transition-[opacity,scale] ease-out-strong motion-reduce:scale-100'
const MENU_STATE = {
  open: 'scale-100 opacity-100 duration-150 starting:scale-[0.97] starting:opacity-0 motion-reduce:starting:scale-100',
  closed: 'pointer-events-none scale-[0.97] opacity-0 duration-100',
}

const icon = (name: string, size: number) => (
  <MaskIcon src={`/dashboard/icons/${name}.svg`} size={size} />
)

interface EventMenuProps {
  /** What the menu is for: names the button and the list. */
  title: string
  /** Figma's booking link menu is 160 wide; an event's is 190. */
  width?: number
  /** Each row only shows when its handler is set. */
  onCopyLink?: () => void
  onSendReminder?: () => void
  /** An offer's menu, which isn't in Figma: sends it again. */
  onResend?: () => void
  onCancel?: () => void
  cancelLabel?: string
  /** Puts the menu above the rows below it while it's on screen. */
  onMountedChange: (mounted: boolean) => void
  className?: string
}

/** The ⋮ at the end of an event's row (Figma 12347:102302) or a booking link's (12289:176387). */
function EventMenu({
  title,
  width = EVENT_MENU.width,
  onCopyLink,
  onSendReminder,
  onResend,
  onCancel,
  cancelLabel = 'Cancel event',
  onMountedChange,
  className = '',
}: EventMenuProps): ReactNode {
  const [open, setOpen] = useState(false)
  const mounted = usePresence(open, EVENT_MOTION.menu.close)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => onMountedChange(mounted), [mounted, onMountedChange])

  useDismiss(open, {
    inside: [root],
    onDismiss: () => setOpen(false),
    returnFocus: () => button.current,
  })

  // The list takes focus on open. Tab closes it, as Escape does.
  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus({ preventScroll: true })
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Tab') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [open])

  // Focus goes back first, so a dialog the action opens can take it from there.
  function pick(action: () => void) {
    setOpen(false)
    button.current?.focus({ preventScroll: true })
    action()
  }

  return (
    <div ref={root} className={`relative flex ${className}`}>
      <TextButton
        ref={button}
        size="sm"
        wrapped
        underline="never"
        iconLeft={icon('ellipsis-vertical-solid', 10)}
        aria-label={`More options for ${title}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        // Figma keeps the button's Hover look while its menu is open.
        className="aria-expanded:bg-bg-transparent-light aria-expanded:text-text-primary"
      />
      {mounted ? (
        <FloatingInput
          width={width}
          inert={!open}
          listProps={{ 'aria-label': `Options for ${title}` }}
          className={`${MENU} ${open ? MENU_STATE.open : MENU_STATE.closed}`}
        >
          {onCopyLink || onSendReminder || onResend ? (
            <FloatingInputSection border={Boolean(onCancel)}>
              {onCopyLink ? (
                <ListItemDefault
                  size={24}
                  mainText="Copy meeting link"
                  icon={icon('link-solid', 13)}
                  onClick={() => pick(onCopyLink)}
                />
              ) : null}
              {onSendReminder ? (
                <ListItemDefault
                  size={24}
                  mainText="Send reminder"
                  icon={icon('bell-alert-solid', 13)}
                  onClick={() => pick(onSendReminder)}
                />
              ) : null}
              {onResend ? (
                <ListItemDefault
                  size={24}
                  mainText="Resend"
                  icon={icon('paper-airplane-solid', 13)}
                  onClick={() => pick(onResend)}
                />
              ) : null}
            </FloatingInputSection>
          ) : null}
          {onCancel ? (
            <FloatingInputSection>
              <ListItemDefault
                size={24}
                danger
                mainText={cancelLabel}
                icon={icon('x-circle-solid', 13)}
                onClick={() => pick(onCancel)}
              />
            </FloatingInputSection>
          ) : null}
        </FloatingInput>
      ) : null}
    </div>
  )
}

export { EventMenu }
export type { EventMenuProps }
