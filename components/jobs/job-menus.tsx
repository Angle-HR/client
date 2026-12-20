'use client'

import { type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, atPointer, clampLeft } from '@/components/jobs/floating'
import { JOB_STATUS_META } from '@/components/jobs/job-status'
import { ListItemDefault } from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { statusTargets } from '@/lib/jobs/actions'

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
}

function JobRowMenu({
  job,
  anchor,
  onAction,
  onChangeStatus,
  onClose,
  atPoint = false,
}: JobRowMenuProps) {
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
      place={(size) =>
        atPoint
          ? atPointer({ x: anchor.left, y: anchor.top }, size)
          : {
              left: Math.max(8, anchor.left - size.width - 3),
              top: Math.max(8, Math.min(anchor.top, window.innerHeight - size.height - 6)),
            }
      }
      width={190}
    >
      <FloatingInputSection>
        <MenuRow icon="user-circle-solid" label="View applicants" onClick={act('applicants')} />
        <MenuRow icon="pencil-square-solid" label="Edit Job" onClick={act('edit')} />
        {/* Only a published listing has a closing date to change. */}
        {job.status === 'open' ? (
          <MenuRow
            icon="calendar-solid"
            label="Change closing date"
            onClick={act('closing-date')}
          />
        ) : null}
        <MenuRow icon="user-circle-solid" label="Assign to…" onClick={act('assign')} />
        <MenuRow icon="document-duplicate-solid" label="Duplicate" onClick={act('duplicate')} />
        <MenuRow icon="link-solid" label="Copy link" onClick={act('copy-link')} />
        <MenuRow icon="arrow-up-tray-solid" label="Export" onClick={act('export')} />
      </FloatingInputSection>
      {/* The list depends on the job's current status. */}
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
      <FloatingInputSection>
        <MenuRow icon="trash-solid" label="Delete" danger onClick={act('delete')} />
      </FloatingInputSection>
    </FloatingMenu>
  )
}

interface ColumnMenuProps {
  label: string
  anchor: AnchorRect
  onSelectAll: () => void
  onExport: () => void
  onClose: () => void
}

function ColumnMenu({ label, anchor, onSelectAll, onExport, onClose }: ColumnMenuProps) {
  return (
    <FloatingMenu
      label={label}
      anchor={anchor}
      onClose={onClose}
      // Centred under the trigger, 1px below it, kept inside the window.
      place={({ width }) => ({
        top: anchor.bottom + 1,
        left: clampLeft((anchor.left + anchor.right) / 2 - width / 2, width),
      })}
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
        <MenuRow
          icon="arrow-up-tray-solid"
          label="Export selection"
          onClick={() => {
            onClose()
            onExport()
          }}
        />
      </FloatingInputSection>
    </FloatingMenu>
  )
}

export { ColumnMenu, FloatingMenu, JobRowMenu, MenuRow }
export type { JobRowAction }
