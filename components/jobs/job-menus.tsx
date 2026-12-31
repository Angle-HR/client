'use client'

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  FLYOUT_AIM_MS,
  Floating,
  atPointer,
  headingInto,
  sideListSide,
  usePointerTrail,
  underOrOver,
} from '@/components/jobs/floating'
import { JOB_STATUS_META } from '@/components/jobs/job-status'
import { ListItemDefault, ListItemWithIcon } from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { allDrafts, statusTargets } from '@/lib/jobs/actions'
import { jobMenuVariant } from '@/lib/jobs/menu-variant'

import type { AnchorRect, FloatingProps } from '@/components/jobs/floating'
import type { Job, JobStatus } from '@/lib/jobs/types'

/**
 * Popover menus for a single job row and for a board column. Figma: the row
 * menu is the "Inputs/Floating Input" in "Each job more action menu"
 * (7964:213402); the column menu is Table/.Subcomponents/more-button
 * (7122:155007).
 *
 * Both render through `Floating`, since their triggers live inside scroll
 * containers that would otherwise clip them.
 */

interface MenuRowProps {
  icon: string
  label: string
  danger?: boolean
  onClick: () => void
}

/** One row: the design system's 24px list item with an icon. */
function MenuRow({ icon, label, danger = false, onClick }: MenuRowProps) {
  return (
    <ListItemDefault
      size={24}
      icon={<DashboardIcon name={icon} size={13} />}
      mainText={label}
      danger={danger}
      onClick={onClick}
    />
  )
}

interface FloatingMenuProps {
  label: string
  anchor: AnchorRect
  place: FloatingProps['place']
  width: number
  onClose: () => void
  /** `FloatingInputSection`s holding `MenuRow`s. */
  children: ReactNode
}

/** The design system's floating panel, placed by `Floating`. */
function FloatingMenu({ label, anchor, place, width, onClose, children }: FloatingMenuProps) {
  return (
    <Floating anchor={anchor} place={place} onClose={onClose}>
      <FloatingInput width={width} listProps={{ 'aria-label': label }}>
        {children}
      </FloatingInput>
    </Floating>
  )
}

type JobRowAction =
  | 'edit'
  | 'applicants'
  | 'closing-date'
  | 'assign'
  | 'duplicate'
  | 'copy-link'
  | 'export'
  | 'delete'

interface JobRowMenuProps {
  job: Job
  anchor: AnchorRect
  onAction: (action: JobRowAction) => void
  onChangeStatus: (status: JobStatus) => void
  onClose: () => void
  /** Opened by a right-click: the anchor is the pointer, and the menu starts there. */
  atPoint?: boolean
  /**
   * Whether this person may change the job's closing date: Tier 1 only, and
   * only on an open job (lib/jobs/permissions, `canChangeClosingDate`).
   */
  canChangeClosingDate: boolean
}

/** The job menu this tab shows: the Filter-style one (B, the default) or Figma's (A). See lib/jobs/menu-variant. */
function JobRowMenu(props: JobRowMenuProps) {
  // Read once on open: the menu only exists in the browser.
  const [variant] = useState(jobMenuVariant)
  return variant === 'b' ? <JobRowMenuB {...props} /> : <JobRowMenuA {...props} />
}

/** Where a menu opened from the ··· button or a right-click goes. */
function rowMenuPlace(anchor: AnchorRect, atPoint: boolean): FloatingProps['place'] {
  return (size) =>
    atPoint
      ? atPointer({ x: anchor.left, y: anchor.top }, size)
      : {
          left: Math.max(8, anchor.left - size.width - 3),
          top: Math.max(8, Math.min(anchor.top, window.innerHeight - size.height - 6)),
        }
}

/** A draft has applicants only if it was open before and moved back. */
const showsApplicants = (job: Job) => !allDrafts([job]) || job.totalApplicants > 0

function JobRowMenuA({
  job,
  anchor,
  onAction,
  onChangeStatus,
  onClose,
  atPoint = false,
  canChangeClosingDate,
}: JobRowMenuProps) {
  const draft = allDrafts([job])

  const act = (action: JobRowAction) => () => {
    onClose()
    onAction(action)
  }

  return (
    <FloatingMenu
      label={`Actions for ${job.title}`}
      anchor={anchor}
      onClose={onClose}
      // Opens to the left of the trigger, level with it, and slides up when it
      // would run off the bottom of the window.
      place={rowMenuPlace(anchor, atPoint)}
      width={190}
    >
      <FloatingInputSection>
        {showsApplicants(job) ? (
          <MenuRow icon="user-circle-solid" label="View applicants" onClick={act('applicants')} />
        ) : null}
        <MenuRow icon="pencil-square-solid" label="Edit Job" onClick={act('edit')} />
        {/* Only a published listing has a closing date to change, and only Tier 1 may. */}
        {canChangeClosingDate ? (
          <MenuRow
            icon="calendar-solid"
            label="Change closing date"
            onClick={act('closing-date')}
          />
        ) : null}
        <MenuRow icon="user-circle-solid" label="Assign to…" onClick={act('assign')} />
        <MenuRow icon="document-duplicate-solid" label="Duplicate" onClick={act('duplicate')} />
        {draft ? null : (
          <>
            <MenuRow icon="link-solid" label="Copy link" onClick={act('copy-link')} />
            <MenuRow icon="arrow-up-tray-solid" label="Export" onClick={act('export')} />
          </>
        )}
      </FloatingInputSection>
      {/* The list depends on the job's current status. */}
      {draft ? null : (
        <FloatingInputSection title="Change status">
          {statusTargets([job]).map((status) => (
            <MenuRow
              key={status}
              icon={JOB_STATUS_META[status].icon}
              label={JOB_STATUS_META[status].shortLabel}
              onClick={() => {
                onClose()
                onChangeStatus(status)
              }}
            />
          ))}
        </FloatingInputSection>
      )}
      <FloatingInputSection>
        <MenuRow icon="trash-solid" label="Delete" danger onClick={act('delete')} />
      </FloatingInputSection>
    </FloatingMenu>
  )
}

/** The Filter menu's width, and its fly-out's (job-filters.tsx, Figma 8440:566828 and 8440:566839). */
const MENU_B_WIDTH = 220
const STATUS_LIST_WIDTH = 178
const STATUS_ROW_ID = 'job-menu-change-status'

/** One row at the Filter menu's size: 32px, a 14px icon. */
// Not in Figma, whose rows are 32 or 24px: version B tries 28px rows (the
// user's call, 20 Dec), the status list's too. Text and icons stay as at 32.
const MENU_B_ROW = 'h-[28px]!'

function MenuRowB({ icon, label, danger = false, onClick }: MenuRowProps) {
  return (
    <ListItemDefault
      icon={<DashboardIcon name={icon} size={14} />}
      mainText={label}
      danger={danger}
      onClick={onClick}
      className={MENU_B_ROW}
    />
  )
}

/**
 * Version B of the job menu (not in Figma; the user's A/B test, 20 Dec): built
 * like the Filter menu. Its rows are the Filter's (14px icons, 220px wide) at
 * 28px tall, and the statuses sit in a list that opens beside a "Change status"
 * row, as the Filter's do: reaching the row opens it at once, another row
 * closes it at once unless the pointer is heading into it, and a click or
 * Enter opens it and moves focus in.
 */
function JobRowMenuB({
  job,
  anchor,
  onAction,
  onChangeStatus,
  onClose,
  atPoint = false,
  canChangeClosingDate,
}: JobRowMenuProps) {
  const [statusList, setStatusList] = useState<{ side: 'left' | 'right' } | null>(null)
  const [focusList, setFocusList] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancelTimer = () => clearTimeout(timer.current)
  useEffect(() => cancelTimer, [])
  const trail = usePointerTrail()
  const draft = allDrafts([job])
  const targets = draft ? [] : statusTargets([job])

  const act = (action: JobRowAction) => () => {
    onClose()
    onAction(action)
  }

  // Beside the menu, its foot level with the menu's foot, so it rises from
  // the Change status row near the bottom rather than hanging below the menu
  // (the user's call, 20 Dec). It opens in front, on the right, unless the
  // window has no room there (22 Dec).
  function openStatusList(row: HTMLElement) {
    cancelTimer()
    if (statusList) return
    const panel = row.closest('[data-floating-panel]')?.getBoundingClientRect()
    setStatusList({ side: panel ? sideListSide(panel, STATUS_LIST_WIDTH) : 'right' })
  }

  function followPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') return
    const { from, to } = trail(event)
    const row = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]')
    if (!row) return
    cancelTimer()
    if (row.id === STATUS_ROW_ID) openStatusList(row)
    else if (statusList) {
      const open = listRef.current?.getBoundingClientRect()
      // On its way into the list: close it only if the pointer stops here.
      if (open && headingInto(from, to, open))
        timer.current = setTimeout(() => setStatusList(null), FLYOUT_AIM_MS)
      else setStatusList(null)
    }
  }

  // A click or Enter moves focus into the list, so the keyboard can reach it.
  useEffect(() => {
    if (!focusList) return
    listRef.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus()
  }, [focusList])

  return (
    <Floating
      anchor={anchor}
      place={rowMenuPlace(anchor, atPoint)}
      onClose={() => {
        cancelTimer()
        onClose()
      }}
    >
      <FloatingInput
        width={MENU_B_WIDTH}
        listProps={{ 'aria-label': `Actions for ${job.title}` }}
        onPointerMove={followPointer}
      >
        {/* One run of rows, then the panel's divider above Delete. */}
        <FloatingInputSection border>
          {showsApplicants(job) ? (
            <MenuRowB
              icon="user-circle-solid"
              label="View applicants"
              onClick={act('applicants')}
            />
          ) : null}
          <MenuRowB icon="pencil-square-solid" label="Edit Job" onClick={act('edit')} />
          {canChangeClosingDate ? (
            <MenuRowB
              icon="calendar-solid"
              label="Change closing date"
              onClick={act('closing-date')}
            />
          ) : null}
          <MenuRowB icon="user-circle-solid" label="Assign to…" onClick={act('assign')} />
          <MenuRowB icon="document-duplicate-solid" label="Duplicate" onClick={act('duplicate')} />
          {draft ? null : (
            <>
              <MenuRowB icon="link-solid" label="Copy link" onClick={act('copy-link')} />
              <MenuRowB icon="arrow-up-tray-solid" label="Export" onClick={act('export')} />
            </>
          )}
          {targets.length > 0 ? (
            <ListItemWithIcon
              id={STATUS_ROW_ID}
              // The Filter menu's Status row icon.
              icon={<DashboardIcon name="tag-solid" size={14} />}
              mainText="Change status"
              trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
              state={statusList ? 'hover' : undefined}
              className={MENU_B_ROW}
              onClick={(event: MouseEvent<HTMLLIElement>) => {
                openStatusList(event.currentTarget)
                setFocusList((count) => count + 1)
              }}
            />
          ) : null}
        </FloatingInputSection>
        <FloatingInputSection>
          <MenuRowB icon="trash-solid" label="Delete" danger onClick={act('delete')} />
        </FloatingInputSection>
      </FloatingInput>

      {statusList ? (
        // Boxless: it only stops a pending close once the pointer is in the list.
        <div
          ref={listRef}
          onPointerEnter={cancelTimer}
          className={`absolute bottom-0 ${statusList.side === 'left' ? 'right-full' : 'left-full'}`}
        >
          <FloatingInput
            width={STATUS_LIST_WIDTH}
            listProps={{ 'aria-label': `Change status of ${job.title}` }}
          >
            <FloatingInputSection>
              {targets.map((status) => (
                <MenuRowB
                  key={status}
                  icon={JOB_STATUS_META[status].icon}
                  label={JOB_STATUS_META[status].shortLabel}
                  onClick={() => {
                    onClose()
                    onChangeStatus(status)
                  }}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </div>
      ) : null}
    </Floating>
  )
}

interface ColumnMenuProps {
  label: string
  anchor: AnchorRect
  onSelectAll: () => void
  /** Email everyone in the column: only candidates have it. */
  onEmail?: () => void
  /** Left out for someone who can't export. */
  onExport?: () => void
  onClose: () => void
}

function ColumnMenu({ label, anchor, onSelectAll, onEmail, onExport, onClose }: ColumnMenuProps) {
  return (
    <FloatingMenu
      label={label}
      anchor={anchor}
      onClose={onClose}
      // Centred under the trigger, 1px below it, kept inside the window.
      place={(size) =>
        underOrOver(anchor, size, {
          gap: 1,
          left: (anchor.left + anchor.right) / 2 - size.width / 2,
        })
      }
      width={162}
    >
      <FloatingInputSection>
        <MenuRow
          icon="double-check-solid"
          label="Select all in column"
          onClick={() => {
            onClose()
            onSelectAll()
          }}
        />
        {onEmail ? (
          <MenuRow
            icon="envelope-solid"
            label="Email all in column"
            onClick={() => {
              onClose()
              onEmail()
            }}
          />
        ) : null}
        {onExport ? (
          <MenuRow
            icon="arrow-up-tray-solid"
            label="Export selection"
            onClick={() => {
              onClose()
              onExport()
            }}
          />
        ) : null}
      </FloatingInputSection>
    </FloatingMenu>
  )
}

// The candidate row menu uses menu B's sizes too (the user's call, 21 Dec).
export {
  ColumnMenu,
  FloatingMenu,
  JobRowMenu,
  MENU_B_ROW,
  MENU_B_WIDTH,
  MenuRow,
  STATUS_LIST_WIDTH,
}
export type { JobRowAction }
