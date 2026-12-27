'use client'

import { type MouseEvent } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { BoardDropOverlay, useBoardDrag } from '@/components/jobs/board-drag'
import {
  JOB_STATUS_META,
  JobStatusLabel,
  formatPostedDate,
  dotted,
} from '@/components/jobs/job-status'
import { ManagersChip } from '@/components/jobs/managers-chip'
import { ManagersPicker } from '@/components/jobs/managers-picker'
import { Chip } from '@/components/ui'
import { takesJobs } from '@/lib/jobs/actions'

import type { JobGroup, SelectJob } from '@/components/jobs/jobs-table'
import type { Job, JobManager, JobStatus } from '@/lib/jobs/types'

/**
 * The board (grid) view of the jobs page: a Kanban with one column per status.
 * Figma: Table/Grid-coloums (7122:158182) for the column, the Grid layout of
 * Table/Job-Title for its header and of Table/Jobs-Item for the card; the drag
 * states are the "On drag between grids" frame (7964:212736).
 *
 * Dragging a card to another column changes the job's status (the drag
 * itself is components/jobs/board-drag.tsx). Columns are always ordered by
 * date, so a drop lands wherever the date puts it rather than where the
 * pointer was — which is what the overlay label says.
 *
 * A click opens the job. Shift-click picks cards: the run from the last
 * picked card (just the card when none is picked yet), or unpicks a picked one.
 */

interface JobsBoardProps {
  groups: JobGroup[]
  selectedIds: ReadonlySet<string>
  /** The column whose menu is open, so its trigger can show as pressed. */
  menuStatus: JobStatus | null
  onSelect: SelectJob
  /** A plain click (or Enter) on a card: the job's candidates, or a draft's form. */
  onOpen: (jobId: string) => void
  onMoveJob: (jobId: string, status: JobStatus) => void
  onOpenColumnMenu: (status: JobStatus, anchor: DOMRect) => void
  /** The card whose job menu is open, so it keeps its hover look. */
  menuJobId?: string | null
  /**
   * A right-click (or the keyboard's menu key) on a card: the list's job menu,
   * opened at the point. Not in Figma, which has no menu on the card.
   */
  onOpenJobMenu?: (jobId: string, point: DOMRect) => void
  /**
   * Turns each card's Managed by chip into the list's picker, to add people
   * (not in Figma, where the card's chip is plain; the user's call, 20 Dec).
   */
  managing?: Managing
}

/** Everyone who could manage a job, and what to do with the one picked. */
interface Managing {
  people: ReadonlyArray<JobManager>
  onAdd: (jobId: string, person: JobManager) => void
  onRemove?: (jobId: string, person: JobManager) => void
  /** "Invite new team members" picked in the job's list. */
  onInvite?: (jobId: string) => void
}

// Card surfaces. Each state stacks a wash over the card's own background the
// way the design stacks fills, so they stay correct in dark mode. The classes
// are spelled out in full because Tailwind only sees literal class names.
const CARD_SURFACE = {
  rest: 'outline-border-light hover:bg-[image:linear-gradient(var(--bg-transparent-lighter),var(--bg-transparent-lighter))]',
  selected:
    'outline-transparent bg-[image:linear-gradient(var(--color-blue-alpha-5),var(--color-blue-alpha-5))] hover:bg-[image:linear-gradient(var(--bg-transparent-light),var(--bg-transparent-light)),linear-gradient(var(--color-blue-alpha-5),var(--color-blue-alpha-5))]',
  // What a card leaves behind in its column while it is being dragged.
  placeholder:
    'outline-border-light bg-[image:linear-gradient(var(--bg-transparent-medium),var(--bg-transparent-medium))]',
  // The card in hand: Figma draws it in its Hover state (7964:212756).
  lifted:
    'outline-border-light bg-[image:linear-gradient(var(--bg-transparent-lighter),var(--bg-transparent-lighter))]',
  liftedSelected:
    'outline-transparent bg-[image:linear-gradient(var(--bg-transparent-light),var(--bg-transparent-light)),linear-gradient(var(--color-blue-alpha-5),var(--color-blue-alpha-5))]',
  // While its job menu is open the card keeps its Hover look, as a list row
  // does (not in Figma; the user's call, 20 Dec).
  menuOpen:
    'outline-border-light bg-[image:linear-gradient(var(--bg-transparent-lighter),var(--bg-transparent-lighter))]',
  menuOpenSelected:
    'outline-transparent bg-[image:linear-gradient(var(--bg-transparent-light),var(--bg-transparent-light)),linear-gradient(var(--color-blue-alpha-5),var(--color-blue-alpha-5))]',
}

type CardDrag = ReturnType<ReturnType<typeof useBoardDrag>['cardProps']>

/** Chip glyphs are tertiary in the design, whatever the chip's text colour. */
function ChipGlyph({ name }: { name: string }) {
  return (
    <span className="inline-flex text-text-tertiary">
      <DashboardIcon name={name} size={12} />
    </span>
  )
}

type JobCardProps =
  | {
      job: Job
      selected: boolean
      /** Its slot while it is in hand: the placeholder. */
      dragging: boolean
      /** Whether any card is picked, so Shift-click can pick a run. */
      anySelected: boolean
      onSelect: SelectJob
      onOpen: (jobId: string) => void
      drag: CardDrag
      /** Its job menu is open. */
      menuOpen?: boolean
      onOpenMenu?: (jobId: string, point: DOMRect) => void
      managing?: Managing
      lifted?: false
    }
  | {
      /** The copy that follows the pointer: no handlers, Hover state. */
      lifted: true
      job: Job
      selected: boolean
    }

function JobCard(props: JobCardProps) {
  const { job, selected } = props
  const surface = props.lifted
    ? selected
      ? CARD_SURFACE.liftedSelected
      : CARD_SURFACE.lifted
    : props.dragging
      ? CARD_SURFACE.placeholder
      : props.menuOpen
        ? selected
          ? CARD_SURFACE.menuOpenSelected
          : CARD_SURFACE.menuOpen
        : selected
          ? CARD_SURFACE.selected
          : CARD_SURFACE.rest
  const live = props.lifted ? null : props
  const className = `flex w-full shrink-0 rounded-lg-10 bg-bg-secondary p-[4px] shadow-slots-xsmall outline-[0.5px] -outline-offset-[0.5px] transition-colors select-none ${surface}`
  const content = (
    <div
      className={`flex min-w-0 flex-1 flex-col items-start gap-[4px] p-[6px] ${!props.lifted && props.dragging ? 'invisible' : ''}`}
    >
      {/* Figma trims the title to its cap height: a 19px box with the text
            sitting 1px above centre. */}
      <h3 className="flex h-[19px] w-full items-center px-[2px] pb-[2px]">
        {live ? (
          // The card's own control: a card can't be a button with the Managed
          // by button inside it, so the title is the button, and a click
          // anywhere on the card still opens the job (the article's onClick).
          <button
            type="button"
            aria-pressed={selected}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                live.onOpen(job.id)
              } else if (event.key === ' ') {
                // Space picks, as a tick box would; Shift+Space picks a run.
                event.preventDefault()
                if (event.shiftKey) live.onSelect(job.id, { range: live.anySelected && !selected })
                else live.onSelect(job.id, { range: false })
              }
            }}
            // A button clicks on Space's keyup; the keydown above already picked.
            onKeyUp={(event) => {
              if (event.key === ' ') event.preventDefault()
            }}
            className="min-w-0 cursor-grab truncate text-left text-body-s leading-19_5 font-medium text-text-primary outline-none"
          >
            {job.title}
          </button>
        ) : (
          <span className="truncate text-body-s leading-19_5 font-medium text-text-primary">
            {job.title}
          </span>
        )}
      </h3>
      <Chip
        tone="secondary"
        label={dotted(job.department, job.employmentType)}
        icon={<ChipGlyph name="user-group-solid" />}
      />
      <Chip
        fill="transparent"
        label={dotted(job.location, job.workplace)}
        icon={<ChipGlyph name="location-pin-solid" />}
      />
      <Chip
        fill="transparent"
        label={`${job.totalApplicants} (${job.newApplicants})`}
        aria-label={`${job.totalApplicants} applicants, ${job.newApplicants} new`}
        icon={<ChipGlyph name="users-solid" />}
      />
      {live?.managing ? (
        <ManagersPicker
          managers={job.managers}
          people={live.managing.people}
          creatorId={job.createdBy.id}
          onAdd={(person) => live.managing?.onAdd(job.id, person)}
          onRemove={(person) => live.managing?.onRemove?.(job.id, person)}
          onInvite={() => live.managing?.onInvite?.(job.id)}
        />
      ) : (
        <ManagersChip managers={job.managers} />
      )}
      <Chip
        fill="transparent"
        label={formatPostedDate(job.postedAt)}
        icon={<ChipGlyph name="clock-solid" />}
      />
    </div>
  )

  if (props.lifted) return <div className={className}>{content}</div>
  const { onSelect, onOpen, drag, onOpenMenu } = props
  // Shift picks: a run from the last picked card, or this card alone when
  // nothing is picked yet; a picked card is unpicked.
  const pick = () => onSelect(job.id, { range: props.anySelected && !selected })

  return (
    // The hairline is an inset outline so it takes no layout space, like the
    // Figma stroke it stands for.
    <article
      aria-label={job.title}
      // Shift would also stretch the page's text selection to the click.
      onMouseDown={(event: MouseEvent<HTMLElement>) => {
        if (event.shiftKey) event.preventDefault()
      }}
      onClick={(event) => {
        const target = event.target as HTMLElement
        // Clicks from a popup it opened (portalled, but they still bubble up
        // the React tree) and from the card's other controls are theirs.
        if (!event.currentTarget.contains(target)) return
        const control = target.closest('button, a, input, label')
        if (control && !control.matches('h3 > button')) return
        if (event.shiftKey) pick()
        else onOpen(job.id)
      }}
      // A right-click, or a two-finger click on a trackpad, opens the job's
      // menu (the list's ··· menu) at the pointer in place of the browser's.
      // The keyboard's menu key has no pointer: it opens just inside the card.
      onContextMenu={
        onOpenMenu
          ? (event) => {
              event.preventDefault()
              const card = event.currentTarget.getBoundingClientRect()
              const keyed = event.clientX === 0 && event.clientY === 0
              const x = keyed ? card.left + 12 : event.clientX
              const y = keyed ? card.top + 12 : event.clientY
              onOpenMenu(job.id, new DOMRect(x, y, 0, 0))
            }
          : undefined
      }
      {...drag}
      className={`${className} cursor-grab`}
    >
      {content}
    </article>
  )
}

interface BoardColumnProps {
  group: JobGroup
  selectedIds: ReadonlySet<string>
  /** The card in hand, whose slot shows the placeholder. */
  liftedId: string | null
  /** A card from another column is held over this one: the drop veil. */
  dropTarget: boolean
  /** Figma's Active column: held over, or just dropped on until the pointer leaves. */
  active: boolean
  menuOpen: boolean
  onOpenMenu: (status: JobStatus, anchor: DOMRect) => void
  menuJobId?: string | null
  onOpenJobMenu?: (jobId: string, point: DOMRect) => void
  managing?: Managing
  onSelect: SelectJob
  onOpen: (jobId: string) => void
  drop: ReturnType<ReturnType<typeof useBoardDrag>['columnProps']>
  cardDrag: (jobId: string) => CardDrag
}

function BoardColumn({
  group,
  selectedIds,
  liftedId,
  dropTarget,
  active,
  menuOpen,
  onOpenMenu,
  menuJobId,
  onOpenJobMenu,
  managing,
  onSelect,
  onOpen,
  drop,
  cardDrag,
}: BoardColumnProps) {
  const meta = JOB_STATUS_META[group.status]

  return (
    <section
      aria-label={meta.label}
      {...drop}
      className={`flex w-[334px] shrink-0 flex-col gap-[10px] rounded-xs-4 p-[8px] transition-colors ${active ? meta.tintClass : 'bg-bg-transparent-lighter'}`}
    >
      {/* Not in Figma: the header sticks to the top of the board while its
          cards scroll, as the list's group headers do. Figma's fills: an
          opaque bg/secondary under bg/Transparent/lighter at rest and the
          status tint on Hover, which a held-over or just-dropped-on column
          shows too. */}
      <header className="sticky top-0 z-[2] shrink-0 bg-bg-secondary">
        <div
          className={`flex h-[32px] items-center justify-between gap-[4px] pr-[2px] pl-[10px] transition-colors ${active ? meta.tintClass : `bg-bg-transparent-lighter ${meta.hoverTintClass}`}`}
        >
          <span className="inline-flex items-center gap-[3px]">
            <JobStatusLabel status={group.status} gapClass="gap-[6px]" />
            {/* Baseline-aligned to the label in the design, which lands the
                smaller counter 1px below the label's centre line. */}
            <span className="relative top-px inline-flex items-center gap-[3px] text-caption-s leading-16 text-text-tertiary">
              <span aria-hidden="true">·</span>
              {group.jobs.length}
            </span>
          </span>
          <button
            type="button"
            aria-label={`${meta.label} column actions`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={(event) =>
              onOpenMenu(group.status, event.currentTarget.getBoundingClientRect())
            }
            className={`inline-flex items-center justify-center rounded-xs-4 p-[6px] transition-colors hover:bg-bg-transparent-light hover:text-text-primary ${menuOpen ? 'bg-bg-transparent-light text-text-primary' : 'text-text-secondary'}`}
          >
            <DashboardIcon name="ellipsis-horizontal-solid" size={10} />
          </button>
        </div>
      </header>

      <div className="relative flex min-h-[159px] flex-1 flex-col gap-[10px]">
        {group.jobs.map((job) => (
          <JobCard
            key={job.id}
            job={job}
            selected={selectedIds.has(job.id)}
            dragging={liftedId === job.id}
            anySelected={selectedIds.size > 0}
            onSelect={onSelect}
            onOpen={onOpen}
            drag={cardDrag(job.id)}
            menuOpen={menuJobId === job.id}
            onOpenMenu={onOpenJobMenu}
            managing={managing}
          />
        ))}

        {dropTarget ? <BoardDropOverlay label="Board ordered by date created" /> : null}
      </div>
    </section>
  )
}

function JobsBoard({
  groups,
  selectedIds,
  menuStatus,
  onSelect,
  onOpen,
  onMoveJob,
  onOpenColumnMenu,
  menuJobId = null,
  onOpenJobMenu,
  managing,
}: JobsBoardProps) {
  const board = useBoardDrag({
    onDrop: (jobId, status) => onMoveJob(jobId, status as JobStatus),
    canDrop: takesJobs,
  })
  const lifted = board.liftedId
    ? groups.flatMap((group) => group.jobs).find((job) => job.id === board.liftedId)
    : undefined

  return (
    // The scroller and the row of columns are separate boxes. Columns stretched
    // straight inside the scroller would only be as tall as its visible
    // height, and a long column's cards would run on past its background. The
    // row is at least that tall and otherwise as tall as its longest column,
    // so every column's background reaches the last card.
    <div className="min-h-0 flex-1 overflow-auto overscroll-none px-[8px] pb-[8px]">
      <div className="flex min-h-full w-max items-stretch gap-[8px]">
        {groups.map((group) => (
          <BoardColumn
            key={group.status}
            group={group}
            selectedIds={selectedIds}
            liftedId={board.liftedId}
            dropTarget={board.over === group.status}
            active={board.over === group.status || board.landed === group.status}
            menuOpen={menuStatus === group.status}
            onOpenMenu={onOpenColumnMenu}
            menuJobId={menuJobId}
            onOpenJobMenu={onOpenJobMenu}
            managing={managing}
            onSelect={onSelect}
            onOpen={onOpen}
            drop={board.columnProps(group.status)}
            cardDrag={(jobId) => board.cardProps(jobId, group.status)}
          />
        ))}
      </div>
      {board.renderLayer(
        lifted ? <JobCard lifted job={lifted} selected={selectedIds.has(lifted.id)} /> : null,
      )}
    </div>
  )
}

export { CARD_SURFACE, ChipGlyph, JobsBoard }
export type { JobsBoardProps }
