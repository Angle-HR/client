'use client'

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react'

import { StageAvatar } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, atPointer, toAnchor } from '@/components/jobs/floating'
import { moveOptionsFor } from '@/lib/applications/stages'

import type { AnchorRect } from '@/components/jobs/floating'
import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage } from '@/lib/applications/pipeline'

/** Items the keyboard can reach: a disabled button can't take focus. */
const ENABLED_ITEM = '[role="menuitem"]:not(:disabled)'

/**
 * Keyboard focus looks like the pointer's hover, as the jobs menu's
 * highlighted row does. Not in Figma, which draws no focus state for it.
 */
const ITEM_FOCUS = 'outline-none focus-visible:bg-bg-transparent-light'

interface RowMenuItemProps {
  icon?: ReactNode
  label: string
  disabled?: boolean
  danger?: boolean
  /** A chevron after the label, for an item that opens a submenu. */
  suffix?: string
  onClick?: () => void
}

/** One line of the row menu (01, 02). */
function RowMenuItem({
  icon,
  label,
  disabled = false,
  danger = false,
  suffix,
  onClick,
}: RowMenuItemProps): ReactElement {
  return (
    <li role="none">
      <button
        type="button"
        role="menuitem"
        disabled={disabled}
        onClick={onClick}
        // The right arrow opens it too.
        data-submenu={suffix ? '' : undefined}
        className={`flex h-[24px] w-full items-center gap-[6px] rounded-sm-7 px-[6px] text-left text-body-s leading-19_5 transition-colors hover:bg-bg-transparent-light disabled:cursor-not-allowed disabled:text-text-tertiary disabled:hover:bg-transparent ${ITEM_FOCUS} ${danger ? 'text-text-error' : 'text-text-secondary'}`}
      >
        {icon ? <span className="inline-flex shrink-0">{icon}</span> : null}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {suffix ? (
          <span className="inline-flex shrink-0 text-text-tertiary">
            <DashboardIcon name={suffix} size={14} />
          </span>
        ) : null}
      </button>
    </li>
  )
}

interface CandidateRowMenuProps {
  row: Applicant
  stages: ReadonlyArray<PipelineStage>
  onView: () => void
  /** Picks a stage from the submenu. Disqualified opens the dialog; the rest move at once. */
  onPick: (stage: PipelineStage) => void
  onAddNote: () => void
  onCompose: () => void
  onSchedule: () => void
  onToggleFollow: () => void
  onDownloadCv: () => void
  /** Whether the signed-in person may move or disqualify this job's applications. */
  canDecide: boolean
  /** For the row: `openAt` opens the menu at the pointer on a right-click. */
  ref?: Ref<RowMenuHandle>
}

interface RowMenuHandle {
  openAt: (x: number, y: number) => void
}

/** Under the ··· button, right-aligned to it; or, from a right-click, at the pointer. */
type MenuPlace = { from: 'button'; anchor: AnchorRect } | { from: 'pointer'; x: number; y: number }

/**
 * The "…" menu on a table row: View profile, the Move to stage submenu,
 * Disqualify, and Download CV. The rest are drawn but have no endpoint yet.
 * It opens in `Floating`, portalled to the body so the table's scroll box does
 * not clip it. From the keyboard: focus moves to the first item, ↑ ↓ Home End
 * move, → opens Move to stage and ← goes back, Escape closes it and returns
 * focus to the ··· button, and Tab closes it and moves on from the button.
 */
function CandidateRowMenu({
  row,
  stages,
  onView,
  onPick,
  onAddNote,
  onCompose,
  onSchedule,
  onToggleFollow,
  onDownloadCv,
  canDecide,
  ref,
}: CandidateRowMenuProps): ReactElement {
  const [place, setPlace] = useState<MenuPlace | null>(null)
  const [submenu, setSubmenu] = useState(false)
  const open = place !== null
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLUListElement>(null)
  // Which list focus was last moved into, so switching lists moves it again.
  const focusedList = useRef<'main' | 'submenu'>('main')
  const name = row.name || row.email

  function close(): void {
    setPlace(null)
    setSubmenu(false)
  }

  // Floating closes it on Escape and a press outside. So does a scroll: the
  // menu is fixed, so it would be left behind.
  useEffect(() => {
    if (!open) return
    function onScroll(): void {
      setPlace(null)
      setSubmenu(false)
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [open])

  // Floating focuses the first item on open. Going into Move to stage focuses
  // its first stage; coming back focuses the Move to stage item.
  useEffect(() => {
    if (!open) {
      focusedList.current = 'main'
      return
    }
    const list = submenu ? 'submenu' : 'main'
    if (list === focusedList.current) return
    focusedList.current = list
    const menu = menuRef.current
    const target = submenu
      ? (menu?.querySelector<HTMLElement>(`${ENABLED_ITEM}:not([data-menu-back])`) ??
        menu?.querySelector<HTMLElement>('[data-menu-back]'))
      : menu?.querySelector<HTMLElement>('[data-submenu]')
    target?.focus({ preventScroll: true })
  }, [open, submenu])

  // A right-click on the row: the menu's corner at the pointer, flipped
  // left or up before paint when it would run off the window.
  useImperativeHandle(ref, () => ({
    openAt(x, y) {
      setSubmenu(false)
      setPlace({ from: 'pointer', x, y })
    },
  }))

  function toggle(): void {
    if (open) {
      close()
      return
    }
    const rect = buttonRef.current?.getBoundingClientRect()
    if (rect) setPlace({ from: 'button', anchor: toAnchor(rect) })
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLUListElement>): void {
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>(ENABLED_ITEM)]
    const focused = document.activeElement
    switch (event.key) {
      // Floating moves ↑ and ↓.
      case 'Home':
      case 'End':
        event.preventDefault()
        items.at(event.key === 'Home' ? 0 : -1)?.focus({ preventScroll: true })
        return
      case 'ArrowRight':
        if (!submenu && focused instanceof HTMLElement && focused.hasAttribute('data-submenu')) {
          event.preventDefault()
          setSubmenu(true)
        }
        return
      case 'ArrowLeft':
        if (submenu) {
          event.preventDefault()
          setSubmenu(false)
        }
        return
      case 'Tab':
        // The menu sits at the end of the page, so Tab would leave the table
        // behind. Back on the ··· button, the browser's Tab moves on from there.
        buttonRef.current?.focus({ preventScroll: true })
        close()
    }
  }

  // Focus follows the pointer, so the arrow keys carry on from the hovered
  // item, as they do in the jobs menu.
  function followPointer(event: PointerEvent<HTMLUListElement>): void {
    if (event.pointerType === 'touch' || !(event.target instanceof Element)) return
    const item = event.target.closest<HTMLElement>(ENABLED_ITEM)
    if (item && item !== document.activeElement) item.focus({ preventScroll: true })
  }

  function choose(action: () => void): void {
    close()
    action()
  }

  // The list does not say who opened a flagged application, so Disqualify is offered; the
  // server refuses it for anyone but the last opener, and that refusal shows as an error.
  // Move to and Disqualify need a decider on the job; the design draws them disabled otherwise (01).
  const options = moveOptionsFor(stages, { status: row.status, stageId: row.stageId }, canDecide)
  const disqualify = options.find((option) => option.stage.kind === 'disqualified')

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${name}`}
        onClick={toggle}
        className="inline-flex items-center justify-center rounded-xs-4 p-[6px] text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
      >
        <DashboardIcon name="ellipsis-horizontal-solid" size={11} />
      </button>
      {place ? (
        <Floating
          anchor={
            place.from === 'button'
              ? place.anchor
              : { top: place.y, left: place.x, right: place.x, bottom: place.y }
          }
          place={(size) =>
            place.from === 'button'
              ? { top: place.anchor.bottom + 4, left: place.anchor.right - size.width }
              : atPointer({ x: place.x, y: place.y }, size)
          }
          inside={[buttonRef]}
          returnFocus={() => buttonRef.current}
          onClose={close}
        >
          <ul
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${name}`}
            // The menu sits in the body, but a click on it must not open the row.
            onClick={(event) => event.stopPropagation()}
            onKeyDown={onMenuKeyDown}
            onPointerMove={followPointer}
            className="flex w-[190px] flex-col rounded-lg-10 bg-bg-primary px-[1px] pt-[1px] pb-[5px] shadow-md outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
          >
            {submenu ? (
              <>
                <li role="none" className="flex h-[29px] items-center gap-[2px] px-[2px]">
                  <button
                    type="button"
                    role="menuitem"
                    aria-label="Back"
                    data-menu-back=""
                    onClick={() => setSubmenu(false)}
                    className={`inline-flex h-[24px] w-[24px] items-center justify-center rounded-sm-7 text-text-secondary hover:bg-bg-transparent-light ${ITEM_FOCUS}`}
                  >
                    <DashboardIcon name="chevron-left-solid" size={14} />
                  </button>
                  <span className="text-body-xs leading-19_2 font-medium text-text-secondary">
                    Move to stage
                  </span>
                </li>
                {options.map((option) => (
                  <RowMenuItem
                    key={option.stage.id}
                    label={option.stage.name}
                    disabled={!option.enabled}
                    icon={<StageAvatar kind={option.stage.kind} menu />}
                    onClick={() => choose(() => onPick(option.stage))}
                  />
                ))}
              </>
            ) : (
              <>
                <RowMenuItem
                  label="View profile"
                  icon={<DashboardIcon name="eye-solid" size={13} />}
                  onClick={() => choose(onView)}
                />
                <RowMenuItem
                  label="Send email"
                  disabled={!canDecide}
                  onClick={() => choose(onCompose)}
                  icon={<DashboardIcon name="envelope-solid" size={13} />}
                />
                <RowMenuItem
                  label="Schedule interview"
                  disabled={!canDecide}
                  onClick={() => choose(onSchedule)}
                  icon={<DashboardIcon name="calendar-solid" size={13} />}
                />
                <RowMenuItem
                  label="Move to stage"
                  disabled={!canDecide}
                  icon={<DashboardIcon name="chevron-double-right-solid" size={13} />}
                  suffix="chev-right-solid"
                  onClick={() => setSubmenu(true)}
                />
                <RowMenuItem
                  label="Disqualify…"
                  disabled={!disqualify?.enabled}
                  icon={<DashboardIcon name="minus-circle-solid" size={13} />}
                  onClick={() => disqualify && choose(() => onPick(disqualify.stage))}
                />
                <RowMenuItem
                  label="Add note"
                  onClick={() => choose(onAddNote)}
                  icon={<DashboardIcon name="pencil-square-solid" size={13} />}
                />
                <RowMenuItem
                  label={row.followed ? 'Unfollow' : 'Follow'}
                  onClick={() => choose(onToggleFollow)}
                  icon={
                    <DashboardIcon
                      name={row.followed ? 'user-minus-solid' : 'user-plus-solid'}
                      size={13}
                    />
                  }
                />
                <RowMenuItem
                  label="Download CV"
                  disabled={!row.hasFiles}
                  icon={<DashboardIcon name="arrow-down-tray-solid" size={13} />}
                  onClick={() => choose(onDownloadCv)}
                />
                <li
                  role="separator"
                  className="mx-[5px] my-[4px] h-px bg-border-transparent-light"
                />
                <RowMenuItem
                  label="Delete candidate"
                  danger
                  disabled
                  icon={<DashboardIcon name="trash-solid" size={14} />}
                />
              </>
            )}
          </ul>
        </Floating>
      ) : null}
    </>
  )
}

export { CandidateRowMenu }
export type { CandidateRowMenuProps, RowMenuHandle }
