import { DashboardIcon } from '@/components/dashboard/nav-config'
import { JOB_STATUS_ORDER } from '@/lib/jobs/actions'

import type { JobStatus } from '@/lib/jobs/types'

/**
 * How each job status reads across the list and the board. Figma:
 * Table/Job-Title (6970:149719).
 *
 * `tintClass` is the wash a hovered board header or an Active board column
 * takes: Figma's bg/table/* tokens (Table/Grid-coloums, Table/Job-Title Grid
 * Hover), which are a step stronger than the bare primitives in dark mode.
 */
interface JobStatusMeta {
  label: string
  /** Short form used in status menus: "Open", not "Open jobs". */
  shortLabel: string
  icon: string
  iconClass: string
  tintClass: string
  hoverTintClass: string
}

const JOB_STATUS_META: Record<JobStatus, JobStatusMeta> = {
  open: {
    label: 'Open jobs',
    shortLabel: 'Open',
    icon: 'play-circle-solid',
    iconClass: 'text-teal-4',
    tintClass: 'bg-bg-table-open',
    hoverTintClass: 'hover:bg-bg-table-open',
  },
  paused: {
    label: 'Paused jobs',
    shortLabel: 'Paused',
    icon: 'pause-circle-solid',
    iconClass: 'text-yellow-4',
    tintClass: 'bg-bg-table-paused',
    hoverTintClass: 'hover:bg-bg-table-paused',
  },
  draft: {
    label: 'Draft',
    shortLabel: 'Draft',
    icon: 'minus-circle-solid',
    iconClass: 'text-aqua-4',
    tintClass: 'bg-bg-table-draft',
    hoverTintClass: 'hover:bg-bg-table-draft',
  },
  closed: {
    label: 'Closed',
    shortLabel: 'Closed',
    icon: 'check-circle-solid',
    iconClass: 'text-green-4',
    tintClass: 'bg-bg-table-closed',
    hoverTintClass: 'hover:bg-bg-table-closed',
  },
  archived: {
    label: 'Archived',
    shortLabel: 'Archived',
    icon: 'stop-solid',
    iconClass: 'text-text-secondary',
    tintClass: 'bg-bg-table-archived',
    hoverTintClass: 'hover:bg-bg-table-archived',
  },
}

/** What a group or column header needs to draw itself. */
type GroupMeta = Pick<
  JobStatusMeta,
  'label' | 'icon' | 'iconClass' | 'tintClass' | 'hoverTintClass'
>

/** The 14px glyph plus its label, as used in group and column headers. */
function GroupLabel({ meta, gapClass }: { meta: GroupMeta; gapClass: string }) {
  return (
    <span className={`inline-flex items-center ${gapClass}`}>
      <span className={`inline-flex ${meta.iconClass}`}>
        <DashboardIcon name={meta.icon} size={14} />
      </span>
      <span className="text-body-xs leading-19_2 font-medium text-text-secondary">
        {meta.label}
      </span>
    </span>
  )
}

function JobStatusLabel({ status, gapClass }: { status: JobStatus; gapClass: string }) {
  return <GroupLabel meta={JOB_STATUS_META[status]} gapClass={gapClass} />
}

/**
 * Separator for "Design · Full-time" style labels. U+00B7 rather than the
 * design's U+22C5, which is outside the Latin subset Inter is loaded with and
 * would fall back to a wider system glyph.
 */
const DOT = '·'

/** "Design · Full-time", or just the one a draft has so far. */
function dotted(...parts: string[]): string {
  return parts.filter(Boolean).join(` ${DOT} `)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * "2026-11-01" → "01 Nov 2026". Built by hand because `Intl` abbreviates
 * September as "Sept" in en-GB, and the design uses three-letter months.
 */
function formatPostedDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${day} ${MONTHS[Number(month) - 1]} ${year}`
}

export {
  DOT,
  dotted,
  GroupLabel,
  JOB_STATUS_META,
  JOB_STATUS_ORDER,
  JobStatusLabel,
  formatPostedDate,
}
export type { GroupMeta, JobStatusMeta }
