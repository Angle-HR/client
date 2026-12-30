'use client'

import { useRef, useState, type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { JOB_STATUS_META } from '@/components/jobs/job-status'
import { MENU_ENTER, MENU_KEY_INSTANT } from '@/components/ui/shared/menu-motion'
import { useDismiss } from '@/components/ui/shared/use-dismiss'

import type { JobStatus } from '@/lib/jobs/types'

/**
 * The floating bar that appears once jobs are selected. Figma:
 * Table/SelectionToolbar (7075:115583) and its menus,
 * Table/.Subcomponents/SelectionToolbar-items (7075:115385).
 *
 * The bar is dark in both themes — it is bound to fixed greys in the design,
 * not to the surface tokens — so the same greys are used directly here.
 */

interface SharedSelectionProps {
  count: number
  onDelete?: () => void
  onClear: () => void
}

interface JobSelectionProps extends SharedSelectionProps {
  kind?: 'jobs'
  /** Statuses the selection can move to; depends on what is selected. */
  statusOptions: JobStatus[]
  /** Every ticked job is a draft: no Change status, Copy links or Export (see `allDrafts`). */
  onlyDrafts?: boolean
  /** Only offered when the selection includes an open job. */
  showClosingDate: boolean
  onChangeStatus: (status: JobStatus) => void
  onChangeClosingDate?: () => void
  onAssign?: () => void
  onDuplicate?: () => void
  onCopyLinks?: () => void
  onExport?: () => void
}

/**
 * Figma's "Template Jobs ? = Yes" variant (Template Multi Actions, 8928:567794):
 * Pin or Unpin, Duplicate, delete and close.
 */
interface TemplateSelectionProps extends SharedSelectionProps {
  kind: 'templates'
  /** Pin when none is pinned, Unpin when all are, neither for a mix. */
  pin: 'pin' | 'unpin' | null
  onPin: () => void
  onDuplicate: () => void
}

type SelectionToolbarProps = JobSelectionProps | TemplateSelectionProps

type OpenMenu = 'status' | 'more' | null

/** How many of the other actions sit on the bar before the rest go into More. */
const INLINE_ACTIONS = 2

const surface =
  'rounded-xl-14 bg-dark-grey-3 outline-[0.5px] -outline-offset-[0.5px] outline-white/10 shadow-[0_8px_16px_#00000014,0_0_4px_#0000000a]'
// Not in Figma: the bar rises 8px into place as it fades in, and goes at once.
const BAR_ENTER =
  'transition-[opacity,translate] duration-150 ease-out-strong starting:opacity-0 motion-safe:starting:translate-y-[8px]'
const control =
  'inline-flex h-[24px] shrink-0 items-center justify-center rounded-sm-7 text-light-grey-7 transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-white/40'

function MenuItem({ icon, label, onClick }: { icon: string; label: string; onClick?: () => void }) {
  return (
    <li role="none">
      <button
        type="button"
        role="menuitem"
        onClick={onClick}
        className="flex h-[24px] w-full items-center gap-[6px] rounded-sm-8 pr-[8px] pl-[6px] text-left text-light-grey-7 transition-colors hover:bg-white/8 hover:text-white focus-visible:bg-white/8 focus-visible:outline-none"
      >
        <DashboardIcon name={icon} size={13} />
        <span className="truncate text-body-s leading-19_5">{label}</span>
      </button>
    </li>
  )
}

function Menu({
  label,
  className,
  children,
}: {
  label: string
  className: string
  children: ReactNode
}) {
  return (
    <ul
      role="menu"
      aria-label={label}
      className={`absolute bottom-full flex w-[147px] flex-col gap-[2px] p-[5px] ${MENU_ENTER} ${MENU_KEY_INSTANT} ${surface} ${className}`}
    >
      {children}
    </ul>
  )
}

function SelectionToolbar(props: SelectionToolbarProps) {
  const { count, onDelete, onClear } = props
  const templates = props.kind === 'templates'
  const [menu, setMenu] = useState<OpenMenu>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  // Escape closes an open menu first, and only then drops the selection.
  // (Inner layer first: two opened together stack in reverse.)
  useDismiss(menu !== null, {
    inside: [rootRef],
    onDismiss: () => setMenu(null),
    returnFocus: () => rootRef.current?.querySelector<HTMLElement>('[aria-expanded="true"]'),
  })
  useDismiss(true, { outsidePress: false, onDismiss: onClear })

  const run = (action?: () => void) => () => {
    setMenu(null)
    action?.()
  }

  return (
    // w-max: placed at left 50%, the bar would otherwise only get the right
    // half of the page's width and squeeze its buttons into each other once
    // Change closing date shows.
    <div
      ref={rootRef}
      role="toolbar"
      aria-label={templates ? 'Selected templates' : 'Selected jobs'}
      className={`absolute bottom-[24px] left-1/2 z-20 flex h-[35px] w-max -translate-x-1/2 items-center gap-[6px] px-[7px] ${BAR_ENTER} ${surface}`}
    >
      <span
        aria-live="polite"
        className="flex h-[16px] items-center border-r border-white/6 px-[10px] text-caption-m leading-17_6 font-medium whitespace-nowrap text-light-grey-7"
      >
        {count} selected
      </span>

      {props.kind === 'templates' ? (
        <TemplateActions {...props} />
      ) : (
        <JobActions {...props} menu={menu} setMenu={setMenu} run={run} />
      )}

      <button
        type="button"
        aria-label={templates ? 'Delete selected templates' : 'Delete selected jobs'}
        onClick={run(onDelete)}
        className={`${control} w-[24px] text-red-7! hover:text-red-7!`}
      >
        <DashboardIcon name="trash-solid" size={14} />
      </button>
      <button
        type="button"
        aria-label="Clear selection"
        onClick={onClear}
        className={`${control} w-[24px]`}
      >
        <DashboardIcon name="x-mark-solid" size={14} />
      </button>
    </div>
  )
}

function TemplateActions({ pin, onPin, onDuplicate }: TemplateSelectionProps) {
  return (
    <>
      {pin ? (
        <button type="button" onClick={onPin} className={`${control} gap-[4px] px-[8px]`}>
          <DashboardIcon name={pin === 'pin' ? 'pin-solid' : 'unpin-solid'} size={14} />
          <span className="text-body-s leading-19_5 font-medium">
            {pin === 'pin' ? 'Pin' : 'Unpin'}
          </span>
        </button>
      ) : null}
      <button type="button" onClick={onDuplicate} className={`${control} gap-[4px] px-[8px]`}>
        <DashboardIcon name="document-duplicate-solid" size={14} />
        <span className="text-body-s leading-19_5 font-medium">Duplicate</span>
      </button>
    </>
  )
}

function JobActions({
  statusOptions,
  onlyDrafts = false,
  showClosingDate,
  onChangeStatus,
  onChangeClosingDate,
  onAssign,
  onDuplicate,
  onCopyLinks,
  onExport,
  menu,
  setMenu,
  run,
}: JobSelectionProps & {
  menu: OpenMenu
  setMenu: (menu: OpenMenu) => void
  run: (action?: () => void) => () => void
}) {
  // Always listed, as before; the handler is optional.
  const others: { icon: string; label: string; onClick?: () => void }[] = [
    { icon: 'user-circle-solid', label: 'Assign to…', onClick: onAssign },
    { icon: 'document-duplicate-solid', label: 'Duplicate', onClick: onDuplicate },
    ...(onlyDrafts
      ? []
      : [
          { icon: 'link-solid', label: 'Copy links', onClick: onCopyLinks },
          { icon: 'arrow-up-tray-solid', label: 'Export selection', onClick: onExport },
        ]),
  ]
  // Change status and Change closing date take their places on the bar first.
  const room = Math.max(0, INLINE_ACTIONS - Number(!onlyDrafts) - Number(showClosingDate))
  const inline = others.slice(0, room)
  const overflow = others.slice(room)
  return (
    <>
      {onlyDrafts ? null : (
        <div className="relative flex">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={menu === 'status'}
            onClick={() => setMenu(menu === 'status' ? null : 'status')}
            className={`${control} gap-[4px] px-[8px]`}
          >
            <DashboardIcon name="viewfinder-circle-solid" size={14} />
            <span className="text-body-s leading-19_5 font-medium">Change status</span>
            <DashboardIcon
              name={menu === 'status' ? 'chevron-up-solid' : 'chevron-down-solid'}
              size={14}
            />
          </button>
          {menu === 'status' ? (
            <Menu label="Change status" className="left-0 mb-[5.5px] origin-bottom-left">
              {statusOptions.map((status) => (
                <MenuItem
                  key={status}
                  icon={JOB_STATUS_META[status].icon}
                  label={JOB_STATUS_META[status].shortLabel}
                  onClick={run(() => onChangeStatus(status))}
                />
              ))}
            </Menu>
          ) : null}
        </div>
      )}

      {showClosingDate ? (
        <button
          type="button"
          onClick={run(onChangeClosingDate)}
          className={`${control} gap-[4px] px-[8px]`}
        >
          <DashboardIcon name="calendar-solid" size={14} />
          <span className="text-body-s leading-19_5 font-medium">Change closing date</span>
        </button>
      ) : null}

      {/* The user's call (29–30 Dec): at most two actions sit on the bar,
          Change status and Change closing date included; the rest go behind
          the ellipsis, which shows only when there's something in it. */}
      {inline.map((action) => (
        <button
          key={action.label}
          type="button"
          onClick={run(action.onClick)}
          className={`${control} gap-[4px] px-[8px]`}
        >
          <DashboardIcon name={action.icon} size={14} />
          <span className="text-body-s leading-19_5 font-medium">{action.label}</span>
        </button>
      ))}

      {/* Not a positioning context: its menu hangs off the bar's right edge. */}
      {overflow.length > 0 ? (
        <div className="flex">
          <button
            type="button"
            aria-label="More actions"
            aria-haspopup="menu"
            aria-expanded={menu === 'more'}
            onClick={() => setMenu(menu === 'more' ? null : 'more')}
            className={`${control} w-[24px]`}
          >
            <DashboardIcon name="ellipsis-horizontal-solid" size={14} />
          </button>
          {menu === 'more' ? (
            <Menu label="More actions" className="right-0 origin-bottom-right">
              {overflow.map((action) => (
                <MenuItem
                  key={action.label}
                  icon={action.icon}
                  label={action.label}
                  onClick={run(action.onClick)}
                />
              ))}
            </Menu>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

export { SelectionToolbar, control as toolbarControl, surface as toolbarSurface }
export type { SelectionToolbarProps, TemplateSelectionProps }
