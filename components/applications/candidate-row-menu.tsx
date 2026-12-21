'use client'

import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type Ref,
} from 'react'

import { MoveToStagePanel } from '@/components/applications/move-to-menu'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, atPointer, toAnchor } from '@/components/jobs/floating'
import { ListItemDefault, ListItemWithIcon } from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { moveOptionsFor } from '@/lib/applications/stages'

import type { AnchorRect } from '@/components/jobs/floating'
import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage } from '@/lib/applications/pipeline'

const WIDTH = 190

interface CandidateRowMenuProps {
  row: Applicant
  stages: ReadonlyArray<PipelineStage>
  onView: () => void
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
  /** For the row: `openAt` opens the menu at the pointer on a right-click. */
  ref?: Ref<RowMenuHandle>
}

interface RowMenuHandle {
  openAt: (x: number, y: number) => void
}

/** Under the ··· button, right-aligned to it; or, from a right-click, at the pointer. */
type MenuPlace = { from: 'button'; anchor: AnchorRect } | { from: 'pointer'; x: number; y: number }

/**
 * Which list shows: the actions, or Move to stage. `highlight` is the row to
 * start on when the list was opened from the keyboard.
 */
interface MenuView {
  list: 'actions' | 'stages'
  highlight?: string
}

/**
 * The ··· menu on a table row, and on a right-click. Figma: "For simple
 * actions" in Candidate more actions (11311:249895). Inputs/Floating Input ↕️,
 * 190px: eight 24px List Item rows with 13px icons, a line, then Delete
 * candidate; Move to stage opens the stages in its place (11311:249926).
 *
 * The permissions follow Figma's "ATS action and compliance" table
 * (11311:249844): Send email, Schedule interview, Move to stage and Disqualify
 * need a decider on the job (Admin or Hiring manager); View profile, Add note,
 * Follow and Download CV are for everyone; Delete candidate is Admin only.
 *
 * It opens in `Floating`, portalled to the body so the table's scroll box
 * does not clip it, and it has the jobs menu's keys (FloatingInput): ↑ ↓ Home
 * End move the highlight, Enter or Space picks, → opens Move to stage and ←
 * goes back, Escape closes it and returns focus to the ··· button, and Tab
 * closes it and moves on from the button.
 */
function CandidateRowMenu({
  row,
  stages,
  onView,
  onPick,
  onAddStage,
  onAddNote,
  onCompose,
  onSchedule,
  onToggleFollow,
  onDownloadCv,
  canDecide,
  ref,
}: CandidateRowMenuProps): ReactElement {
  const [place, setPlace] = useState<MenuPlace | null>(null)
  const [view, setView] = useState<MenuView>({ list: 'actions' })
  const open = place !== null
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  // Which list focus was last moved into, so switching lists moves it again.
  const focusedList = useRef<MenuView['list']>('actions')
  const name = row.name || row.email
  const baseId = useId()
  const rowId = (key: string) => `${baseId}-${key}`
  const stageRowId = (stage: PipelineStage) => rowId(`stage-${stage.id}`)

  function close(): void {
    setPlace(null)
    setView({ list: 'actions' })
  }

  // Floating closes it on Escape and a press outside. So does a scroll: the
  // menu is fixed, so it would be left behind.
  useEffect(() => {
    if (!open) return
    function onScroll(): void {
      setPlace(null)
      setView({ list: 'actions' })
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [open])

  // Floating focuses the list when the menu opens. Switching between the
  // actions and the stages swaps the list, so focus moves into the new one.
  useEffect(() => {
    if (!open) {
      focusedList.current = 'actions'
      return
    }
    if (view.list === focusedList.current) return
    focusedList.current = view.list
    menuRef.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus({ preventScroll: true })
  }, [open, view.list])

  // A right-click on the row: the menu's corner at the pointer, flipped
  // left or up before paint when it would run off the window.
  useImperativeHandle(ref, () => ({
    openAt(x, y) {
      setView({ list: 'actions' })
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
    setView({ list: 'actions', highlight: event.detail === 0 ? rowId('view') : undefined })
    setPlace({ from: 'button', anchor: toAnchor(event.currentTarget.getBoundingClientRect()) })
  }

  // The list does not say who opened a flagged application, so Disqualify is offered; the
  // server refuses it for anyone but the last opener, and that refusal shows as an error.
  // Move to and Disqualify need a decider on the job; the design draws them disabled otherwise (01).
  const options = moveOptionsFor(stages, { status: row.status, stageId: row.stageId }, canDecide)
  const disqualify = options.find((option) => option.stage.kind === 'disqualified')

  function openStages(fromKeyboard: boolean): void {
    const first = options.find((option) => option.enabled)
    setView({
      list: 'stages',
      highlight: fromKeyboard && first ? stageRowId(first.stage) : undefined,
    })
  }

  function backToActions(fromKeyboard: boolean): void {
    setView({ list: 'actions', highlight: fromKeyboard ? rowId('move') : undefined })
  }

  // Runs before FloatingInput's own keys (↑ ↓ Home End Enter Space).
  function onKeys(event: KeyboardEvent<HTMLDivElement>): void {
    const active = event.currentTarget.querySelector<HTMLElement>('[role="listbox"] [data-active]')
    switch (event.key) {
      case 'ArrowRight':
        if (view.list === 'actions' && active?.id === rowId('move')) {
          event.preventDefault()
          openStages(true)
        }
        return
      case 'ArrowLeft':
        if (view.list === 'stages') {
          event.preventDefault()
          backToActions(true)
        }
        return
      case 'Tab':
        // The menu sits at the end of the page, so Tab would leave the table
        // behind. Back on the ··· button, the browser's Tab moves on from there.
        buttonRef.current?.focus({ preventScroll: true })
        close()
    }
  }

  function choose(action: () => void): void {
    close()
    action()
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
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
          {/* The menu sits in the body, but a click on it must not open the row. */}
          <div ref={menuRef} onClick={(event) => event.stopPropagation()}>
            {view.list === 'stages' ? (
              <MoveToStagePanel
                // A new panel per opening, so its starting row applies.
                key="stages"
                options={options}
                rowId={stageRowId}
                initialActiveId={view.highlight}
                onPick={(stage) => choose(() => onPick(stage))}
                onAddStage={onAddStage ? () => choose(onAddStage) : undefined}
                onBack={() => backToActions(false)}
                onKeyDown={onKeys}
              />
            ) : (
              <FloatingInput
                key="actions"
                width={WIDTH}
                listProps={{ 'aria-label': `Actions for ${name}` }}
                initialActiveId={view.highlight}
                onKeyDown={onKeys}
              >
                <FloatingInputSection border>
                  <ListItemDefault
                    id={rowId('view')}
                    size={24}
                    icon={<DashboardIcon name="eye-solid" size={13} />}
                    mainText="View profile"
                    onClick={() => choose(onView)}
                  />
                  <ListItemDefault
                    size={24}
                    icon={<DashboardIcon name="envelope-solid" size={13} />}
                    mainText="Send email"
                    disabled={!canDecide}
                    onClick={() => choose(onCompose)}
                  />
                  <ListItemDefault
                    size={24}
                    icon={<DashboardIcon name="calendar-solid" size={13} />}
                    mainText="Schedule interview"
                    disabled={!canDecide}
                    onClick={() => choose(onSchedule)}
                  />
                  {/* Figma's List Item "with Icon": 5px in on the right, then a
                      light 14px chevron. */}
                  <ListItemWithIcon
                    id={rowId('move')}
                    size={24}
                    icon={<DashboardIcon name="chevron-double-right-solid" size={13} />}
                    mainText="Move to stage"
                    trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
                    disabled={!canDecide}
                    onClick={(event) => openStages(event.detail === 0)}
                  />
                  <ListItemDefault
                    size={24}
                    icon={<DashboardIcon name="minus-circle-solid" size={13} />}
                    mainText="Disqualify"
                    disabled={!disqualify?.enabled}
                    onClick={() => disqualify && choose(() => onPick(disqualify.stage))}
                  />
                  <ListItemDefault
                    size={24}
                    icon={<DashboardIcon name="pencil-square-solid" size={13} />}
                    mainText="Add note"
                    onClick={() => choose(onAddNote)}
                  />
                  <ListItemDefault
                    size={24}
                    icon={
                      <DashboardIcon
                        name={row.followed ? 'user-minus-solid' : 'user-plus-solid'}
                        size={13}
                      />
                    }
                    // Figma draws Follow; a followed candidate's row offers the way back.
                    mainText={row.followed ? 'Unfollow' : 'Follow'}
                    onClick={() => choose(onToggleFollow)}
                  />
                  <ListItemDefault
                    size={24}
                    icon={<DashboardIcon name="arrow-down-tray-solid" size={13} />}
                    mainText="Download CV"
                    disabled={!row.hasFiles}
                    onClick={() => choose(onDownloadCv)}
                  />
                </FloatingInputSection>
                <FloatingInputSection>
                  {/* Admin only in Figma's table. There is no endpoint to
                      delete an application yet, so it stays disabled. */}
                  <ListItemDefault
                    size={24}
                    icon={<DashboardIcon name="trash-solid" size={14} />}
                    iconSize={14}
                    mainText="Delete candidate"
                    danger
                    disabled
                  />
                </FloatingInputSection>
              </FloatingInput>
            )}
          </div>
        </Floating>
      ) : null}
    </>
  )
}

export { CandidateRowMenu }
export type { CandidateRowMenuProps, RowMenuHandle }
