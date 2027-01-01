'use client'

import {
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type Ref,
} from 'react'

import { MoveToStagePanel, STAGE_ROWS } from '@/components/applications/move-to-menu'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  FLYOUT_AIM_MS,
  Floating,
  atPointer,
  headingInto,
  sideListSide,
  toAnchor,
  usePointerTrail,
} from '@/components/jobs/floating'
import { MENU_B_ROW, MENU_B_WIDTH, STATUS_LIST_WIDTH } from '@/components/jobs/job-menus'
import { ListItemDefault, ListItemWithIcon } from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { contractAction, moveOptionsFor } from '@/lib/applications/stages'

import type { AnchorRect } from '@/components/jobs/floating'
import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage } from '@/lib/applications/pipeline'
import type { MoveOption } from '@/lib/applications/stages'

/** Everyone ticked, for the menu of a ticked row: what it does, it does to all of them. */
interface RowMenuGroup {
  count: number
  options: MoveOption[]
  allFollowed: boolean
  onPick: (stage: PipelineStage) => void
  onEmail: () => void
  onFollow: (next: boolean) => void
}

interface CandidateRowMenuProps {
  row: Applicant
  stages: ReadonlyArray<PipelineStage>
  onView: () => void
  /** Their contract's page, once they have one. */
  onContract?: () => void
  /** Picks a stage from the submenu. Disqualified opens the dialog; the rest move at once. */
  onPick: (stage: PipelineStage) => void
  /** Opens the add-a-stage form; left out when the person cannot manage stages. */
  onAddStage?: () => void
  onAddNote: () => void
  onCompose: () => void
  onSchedule: () => void
  onToggleFollow: () => void
  onDownloadCv: () => void
  /** Whether the signed-in person may move or disqualify this job's applications. */
  canDecide: boolean
  /** Only an admin may move someone back from Hired. */
  isAdmin?: boolean
  /** Set while this row and others are ticked. */
  group?: RowMenuGroup
  /** For the row: `openAt` opens the menu at the pointer on a right-click. */
  ref?: Ref<RowMenuHandle>
  /** Without a ··· button of its own: open from the start until it's closed. */
  pointer?: PointerMenu
  /** What the row can't say yet is still loading: only what doesn't need it can be picked. */
  loading?: boolean
}

interface PointerMenu {
  x: number
  y: number
  /** Under this ··· button instead, and whether a key opened it. */
  button?: { anchor: AnchorRect; byKey: boolean }
  /** What had the row's focus, which it goes back to. */
  trigger: HTMLElement | null
  onClose: () => void
}

interface RowMenuHandle {
  openAt: (x: number, y: number) => void
}

/** Under the ··· button, right-aligned to it; or, from a right-click, at the pointer. */
type MenuPlace = { from: 'button'; anchor: AnchorRect } | { from: 'pointer'; x: number; y: number }

/**
 * The stages list beside the menu: which side, whether focus moved into it
 * (a click, Enter or →; reaching the row with the pointer doesn't), and the
 * row to start on when the keyboard opened it.
 */
interface StagesList {
  side: 'left' | 'right'
  focus: boolean
  highlight?: string
}

/**
 * The ··· menu on a table row, and on a right-click. Figma: "For simple
 * actions" in Candidate more actions (11311:249895): eight List Item rows, a
 * line, then Delete candidate.
 *
 * Not in Figma: it takes the jobs menu's sizes (220px wide, 28px rows, 14px
 * icons; Figma draws 190px and 24px rows), and Move to stage opens the
 * stages beside it as the jobs menu's Change status does, where Figma swaps
 * them in (11311:249926). Reaching the row opens them at once; another row
 * closes them at once unless the pointer is heading into them (the user's
 * call, 21 Dec).
 *
 * The permissions follow Figma's "ATS action and compliance" table
 * (11311:249844): Send email, Schedule interview, Move to stage and Disqualify
 * need a decider on the job (Admin or Hiring manager); View candidate, Add note,
 * Follow and Download CV are for everyone; Delete candidate is Admin only.
 *
 * On a ticked row, with others ticked too, it acts on all of them (the user's
 * call, 27 Dec) and drops the rows for one person only, as the Templates menu
 * does.
 *
 * It opens in `Floating`, portalled to the body so the table's scroll box
 * does not clip it, and it has the jobs menu's keys (FloatingInput): ↑ ↓ Home
 * End move the highlight, Enter or Space picks, → opens the stages and ←
 * goes back, Escape closes it and returns focus to the ··· button, and Tab
 * closes it and moves on from the button.
 */
function CandidateRowMenu({
  row,
  stages,
  onView,
  onContract,
  onPick,
  onAddStage,
  onAddNote,
  onCompose,
  onSchedule,
  onToggleFollow,
  onDownloadCv,
  canDecide,
  isAdmin = false,
  group,
  ref,
  pointer,
  loading = false,
}: CandidateRowMenuProps): ReactElement {
  const [place, setPlace] = useState<MenuPlace | null>(() =>
    pointer?.button
      ? { from: 'button', anchor: pointer.button.anchor }
      : pointer
        ? { from: 'pointer', x: pointer.x, y: pointer.y }
        : null,
  )
  const [stagesList, setStagesList] = useState<StagesList | null>(null)
  const open = place !== null
  const buttonRef = useRef<HTMLElement>(pointer?.trigger ?? null)
  const setButton = (button: HTMLButtonElement | null): void => {
    buttonRef.current = button
  }
  const menuRef = useRef<HTMLDivElement>(null)
  const stagesRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancelTimer = (): void => clearTimeout(timer.current)
  useEffect(() => cancelTimer, [])
  const trail = usePointerTrail()
  const name = row.name || row.email
  const contractLabel = onContract ? contractAction(row.offerStatus) : null
  const baseId = useId()
  const rowId = (key: string) => `${baseId}-${key}`
  const firstRowId = rowId(group ? 'email' : 'view')
  // The actions list's starting row; a new key remounts it to apply one.
  const [actions, setActions] = useState<{ key: number; highlight?: string }>({
    key: 0,
    highlight: pointer?.button?.byKey ? firstRowId : undefined,
  })
  const moveRowId = rowId('move')
  const stageRowId = (stage: PipelineStage) => rowId(`stage-${stage.id}`)

  function close(): void {
    cancelTimer()
    setPlace(null)
    setStagesList(null)
    pointer?.onClose()
  }
  const closeOnScroll = useEffectEvent(close)

  // Floating closes it on Escape and a press outside. So does a scroll: the
  // menu is fixed, so it would be left behind.
  useEffect(() => {
    if (!open) return
    function onScroll(event: Event): void {
      // Scrolling the menu's own lists doesn't.
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return
      closeOnScroll()
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [open])

  // Focus follows the keyboard into the stages list and back out of it.
  const stagesFocused = stagesList?.focus ?? false
  useEffect(() => {
    if (!open) return
    const list = stagesFocused
      ? stagesRef.current
      : menuRef.current?.querySelector('[data-actions]')
    list?.querySelector<HTMLElement>('[role="listbox"]')?.focus({ preventScroll: true })
  }, [open, stagesFocused, actions.key])

  // The stages list starts level with Move to stage, its first stage beside
  // the row, and moves up if it would run off the bottom of the window.
  const stagesShown = stagesList !== null
  useLayoutEffect(() => {
    const list = stagesRef.current
    const move = menuRef.current?.querySelector<HTMLElement>(`[id="${moveRowId}"]`)
    if (!stagesShown || !list || !move) return
    const first = list.querySelector<HTMLElement>('[role="option"]')
    const base = list.offsetParent?.getBoundingClientRect().top ?? 0
    const lead = first ? first.getBoundingClientRect().top - list.getBoundingClientRect().top : 0
    let top = move.getBoundingClientRect().top - base - lead
    const overflow = base + top + list.offsetHeight - (window.innerHeight - 8)
    if (overflow > 0) top -= overflow
    list.style.top = `${top}px`
  }, [stagesShown, moveRowId])

  // A right-click on the row: the menu's corner at the pointer, flipped
  // left or up before paint when it would run off the window.
  useImperativeHandle(ref, () => ({
    openAt(x, y) {
      setStagesList(null)
      setActions((current) => ({ key: current.key + 1 }))
      setPlace({ from: 'pointer', x, y })
    },
  }))

  function toggle(event: MouseEvent<HTMLButtonElement>): void {
    if (open) {
      close()
      return
    }
    // Enter or Space on the button (a click with no pointer) starts on the
    // first row, as a menu opened from the keyboard should.
    setActions((current) => ({
      key: current.key + 1,
      highlight: event.detail === 0 ? firstRowId : undefined,
    }))
    setPlace({ from: 'button', anchor: toAnchor(event.currentTarget.getBoundingClientRect()) })
  }

  // The list does not say who opened a flagged application, so Disqualify is offered; the
  // server refuses it for anyone but the last opener, and that refusal shows as an error.
  // Move to and Disqualify need a decider on the job; the design draws them disabled otherwise (01).
  const options =
    group?.options ??
    moveOptionsFor(stages, { status: row.status, stageId: row.stageId }, canDecide, isAdmin)
  const pick = group?.onPick ?? onPick
  const followed = group ? group.allFollowed : row.followed
  const disqualify = options.find((option) => option.stage.kind === 'disqualified')

  /**
   * Opens the stages beside the menu, in front on the right unless the window
   * has no room there, as the jobs menu's Change status does (22 Dec).
   */
  function openStages({ focus, fromKeyboard }: { focus: boolean; fromKeyboard: boolean }): void {
    cancelTimer()
    if (!canDecide) return
    const panel = menuRef.current?.querySelector('[data-actions]')?.getBoundingClientRect()
    const side = panel ? sideListSide(panel, STATUS_LIST_WIDTH) : 'right'
    const first = options.find((option) => option.enabled)
    setStagesList((current) => ({
      side: current?.side ?? side,
      focus: focus || (current?.focus ?? false),
      highlight: fromKeyboard && first ? stageRowId(first.stage) : current?.highlight,
    }))
  }

  /** Closes the stages; from the keyboard, back on Move to stage. */
  function closeStages(fromKeyboard: boolean): void {
    cancelTimer()
    const hadFocus = stagesList?.focus ?? false
    setStagesList(null)
    if (fromKeyboard || hadFocus)
      setActions((current) => ({ key: current.key + 1, highlight: moveRowId }))
  }

  // As the jobs menu: reaching Move to stage opens the stages; another row
  // closes them, after a moment if the pointer is on its way into them.
  function followPointer(event: PointerEvent<HTMLDivElement>): void {
    if (event.pointerType === 'touch') return
    const { from, to } = trail(event)
    const target = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]')
    if (!target) return
    cancelTimer()
    if (target.id === moveRowId) {
      if (!stagesList) openStages({ focus: false, fromKeyboard: false })
      return
    }
    if (!stagesList) return
    const list = stagesRef.current?.getBoundingClientRect()
    if (list && headingInto(from, to, list))
      timer.current = setTimeout(() => setStagesList(null), FLYOUT_AIM_MS)
    else setStagesList(null)
  }

  function onTab(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key !== 'Tab') return
    // The menu sits at the end of the page, so Tab would leave the table
    // behind. Back on the ··· button, the browser's Tab moves on from there.
    buttonRef.current?.focus({ preventScroll: true })
    close()
  }

  // Runs before FloatingInput's own keys (↑ ↓ Home End Enter Space).
  function onActionKeys(event: KeyboardEvent<HTMLDivElement>): void {
    const active = event.currentTarget.querySelector<HTMLElement>('[role="listbox"] [data-active]')
    if (event.key === 'ArrowRight' && active?.id === moveRowId) {
      event.preventDefault()
      openStages({ focus: true, fromKeyboard: true })
      return
    }
    onTab(event)
  }

  function onStageKeys(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      closeStages(true)
      return
    }
    onTab(event)
  }

  function choose(action: () => void): void {
    close()
    action()
  }

  return (
    <>
      {pointer ? null : (
        <button
          ref={setButton}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`More actions for ${name}`}
          onClick={toggle}
          className="inline-flex items-center justify-center rounded-xs-4 p-[6px] text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
        >
          <DashboardIcon name="ellipsis-horizontal-solid" size={11} />
        </button>
      )}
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
          entrance="fade"
        >
          {/* The menu sits in the body, but a click on it must not open the row. */}
          <div ref={menuRef} onClick={(event) => event.stopPropagation()}>
            <FloatingInput
              key={actions.key}
              data-actions=""
              width={MENU_B_WIDTH}
              listProps={{
                'aria-label': `Actions for ${group ? `${group.count} candidates` : name}`,
              }}
              initialActiveId={actions.highlight}
              onKeyDown={onActionKeys}
              onPointerMove={followPointer}
            >
              <FloatingInputSection border={!group}>
                {group ? null : (
                  <MenuRow
                    id={rowId('view')}
                    icon="eye-solid"
                    // Figma: "View profile" (the user's call, 1 Jan).
                    label="View candidate"
                    onClick={() => choose(onView)}
                  />
                )}
                {/* Figma 11311:255349 and 255406: once there is a contract. */}
                {!group && contractLabel ? (
                  <MenuRow
                    icon="document-text-solid"
                    label={contractLabel}
                    disabled={!canDecide}
                    onClick={() => choose(() => onContract?.())}
                  />
                ) : null}
                <MenuRow
                  id={rowId('email')}
                  icon="envelope-solid"
                  label="Send email"
                  disabled={!canDecide}
                  onClick={() => choose(group?.onEmail ?? onCompose)}
                />
                {group ? null : (
                  <MenuRow
                    icon="calendar-solid"
                    label="Schedule interview"
                    disabled={!canDecide}
                    onClick={() => choose(onSchedule)}
                  />
                )}
                {/* Figma's List Item "with Icon": 5px in on the right, then a
                    light 14px chevron. */}
                <ListItemWithIcon
                  id={moveRowId}
                  icon={<DashboardIcon name="chevron-double-right-solid" size={14} />}
                  mainText="Move to stage"
                  trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
                  state={stagesList ? 'hover' : undefined}
                  disabled={!canDecide}
                  className={MENU_B_ROW}
                  onClick={(event: MouseEvent<HTMLLIElement>) =>
                    openStages({ focus: true, fromKeyboard: event.detail === 0 })
                  }
                />
                <MenuRow
                  icon="minus-circle-solid"
                  label="Disqualify"
                  disabled={!disqualify?.enabled}
                  onClick={() => disqualify && choose(() => pick(disqualify.stage))}
                />
                {group ? null : (
                  <MenuRow
                    icon="pencil-square-solid"
                    label="Add note"
                    onClick={() => choose(onAddNote)}
                  />
                )}
                <MenuRow
                  icon={followed ? 'user-minus-solid' : 'user-plus-solid'}
                  // Figma draws Follow; a followed candidate's row offers the way back.
                  label={followed ? 'Unfollow' : 'Follow'}
                  disabled={loading}
                  onClick={() => choose(group ? () => group.onFollow(!followed) : onToggleFollow)}
                />
                {group ? null : (
                  <MenuRow
                    icon="arrow-down-tray-solid"
                    label="Download CV"
                    disabled={loading || !row.hasFiles}
                    onClick={() => choose(onDownloadCv)}
                  />
                )}
              </FloatingInputSection>
              {group ? null : (
                <FloatingInputSection>
                  {/* Admin only in Figma's table. There is no endpoint to
                      delete an application yet, so it stays disabled. */}
                  <MenuRow icon="trash-solid" label="Delete candidate" danger disabled />
                </FloatingInputSection>
              )}
            </FloatingInput>

            {stagesList ? (
              // Boxless: it only stops a pending close once the pointer is in it.
              <div
                ref={stagesRef}
                onPointerEnter={cancelTimer}
                className={`absolute ${stagesList.side === 'left' ? 'right-full' : 'left-full'}`}
              >
                <MoveToStagePanel
                  // A new list when focus moves in, so its starting row applies.
                  key={`${stagesList.focus}:${stagesList.highlight ?? ''}`}
                  options={options}
                  rowId={stageRowId}
                  initialActiveId={stagesList.highlight}
                  onPick={(stage) => choose(() => pick(stage))}
                  onAddStage={onAddStage ? () => choose(onAddStage) : undefined}
                  withAddStage
                  menuRows={STAGE_ROWS}
                  onKeyDown={onStageKeys}
                />
              </div>
            ) : null}
          </div>
        </Floating>
      ) : null}
    </>
  )
}

/** One row at the jobs menu's size: 28px, a 14px icon. */
function MenuRow({
  id,
  icon,
  label,
  danger = false,
  disabled = false,
  onClick,
}: {
  id?: string
  icon: string
  label: string
  danger?: boolean
  disabled?: boolean
  onClick?: () => void
}): ReactElement {
  return (
    <ListItemDefault
      id={id}
      icon={<DashboardIcon name={icon} size={14} />}
      mainText={label}
      danger={danger}
      disabled={disabled}
      onClick={onClick}
      className={MENU_B_ROW}
    />
  )
}

export { CandidateRowMenu }
export type { CandidateRowMenuProps, PointerMenu, RowMenuGroup, RowMenuHandle }
