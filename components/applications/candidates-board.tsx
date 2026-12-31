'use client'

import { useId, useRef, useState } from 'react'

import { CandidateLinks } from '@/components/applications/candidate-links'
import { formatDate } from '@/components/applications/candidates-table'
import { StageAvatar } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { BoardDropOverlay, useBoardDrag } from '@/components/jobs/board-drag'
import { toAnchor, type AnchorRect } from '@/components/jobs/floating'
import { ColumnMenu } from '@/components/jobs/job-menus'
import { dotted } from '@/components/jobs/job-status'
import { CARD_SURFACE, ChipGlyph } from '@/components/jobs/jobs-board'
import { Chip, Tag } from '@/components/ui'
import { syncScroll, useLinkedScroll } from '@/components/ui/shared/use-linked-scroll'
import { marketName } from '@/lib/markets'
import { selectClick } from '@/lib/selection'

import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage } from '@/lib/applications/pipeline'

/**
 * The grid view of a job's candidates: one column per stage, like the jobs
 * board (components/jobs/jobs-board.tsx), whose column and card styles it
 * shares. The column header's glyph is the stage's own, from Figma
 * 🟧 Chips/job-stage (9598:456542). The card is the Grid layout of Figma
 * Table/Candidates-Item (9598:455447): its surface, padding and five rows.
 *
 * Figma's Grid card still shows a job (team, location, applicants, manager,
 * date), so the rows here are ours: company and experience in the grey chip,
 * then location, links and the date applied.
 *
 * Dragging a card to another column moves the candidate there, through the
 * same path as the row menu's Move to (Disqualified and Offer ask first).
 */

interface CandidatesBoardProps {
  rows: ReadonlyArray<Applicant>
  /** The columns, in pipeline order. */
  stages: ReadonlyArray<PipelineStage>
  /** The candidate whose panel is open: Figma's Selected card. */
  selectedId: string | null
  onOpen: (id: string) => void
  /** Cards picked with Shift-click, for the bulk bar. */
  checked?: ReadonlySet<string>
  /** Shift-click on a card: `range` picks the run from the last picked card. */
  onCheck?: (id: string, options: { range: boolean }) => void
  /** A card dropped on another stage. */
  onMove: (row: Applicant, stage: PipelineStage) => void
  /** Ticks everyone in a column. With it, each column has the jobs board's ⋯ menu. */
  onSelectColumn?: (stage: PipelineStage) => void
  /** Writes to everyone in a column. Left out when the signed-in person may not email them. */
  onEmailColumn?: (stage: PipelineStage) => void
  /** Left out when the signed-in person may not export candidates. */
  onExportColumn?: (stage: PipelineStage) => void
  /** Whether the signed-in person may move this job's candidates. */
  canDecide: boolean
  /** How far down the page's scroll area the column titles pin: under its pinned toolbar. */
  stickyTop?: number
}

type BoardDrag = ReturnType<typeof useBoardDrag>
type CardDrag = ReturnType<BoardDrag['cardProps']>

type CandidateCardProps =
  | {
      row: Applicant
      selected: boolean
      /** Its slot while it is in hand: the placeholder. */
      dragging: boolean
      onOpen: (id: string) => void
      /** Picked with Shift-click. */
      checked: boolean
      /** Whether any card is picked, so Shift-click can pick a run. */
      onCheck?: (id: string, options: { range: boolean }) => void
      /** Left out when the signed-in person may not move candidates. */
      drag?: CardDrag
      lifted?: false
    }
  | {
      /** The copy that follows the pointer: no handlers, Hover state. */
      lifted: true
      row: Applicant
      selected: boolean
    }

function CandidateCard(props: CandidateCardProps) {
  const { row, selected } = props
  const name = row.name || row.email
  const lifted = props.lifted === true
  const dragging = !props.lifted && props.dragging
  const drag = props.lifted ? undefined : props.drag

  const checked = !props.lifted && props.checked
  // Picked cards share the open card's Selected look, as the jobs board's do.
  const surface = lifted
    ? selected
      ? CARD_SURFACE.liftedSelected
      : CARD_SURFACE.lifted
    : dragging
      ? CARD_SURFACE.placeholder
      : selected || checked
        ? CARD_SURFACE.selected
        : CARD_SURFACE.rest

  // A click opens the candidate; Shift-click picks a run and ⌘-click this card
  // alone, as in the table.
  function activate(pick: ReturnType<typeof selectClick>) {
    if (props.lifted) return
    if (pick && props.onCheck) props.onCheck(row.id, pick)
    else props.onOpen(row.id)
  }

  return (
    <article
      aria-label={checked ? `${name}, selected` : name}
      aria-current={selected && !lifted ? 'true' : undefined}
      aria-hidden={lifted || undefined}
      onClick={
        props.lifted
          ? undefined
          : (event) => {
              // The link chips keep their own clicks.
              if ((event.target as HTMLElement).closest('a')) return
              activate(selectClick(event))
            }
      }
      // Shift would also stretch the page's text selection to the click.
      onMouseDown={(event) => {
        if (event.shiftKey && !props.lifted && props.onCheck) event.preventDefault()
      }}
      {...drag}
      className={`flex w-full shrink-0 cursor-pointer rounded-lg-10 bg-bg-secondary p-[4px] shadow-slots-xsmall outline-[0.5px] -outline-offset-[0.5px] transition-colors ${drag ? 'select-none active:cursor-grabbing' : ''} ${surface}`}
    >
      <div
        className={`flex min-w-0 flex-1 flex-col items-start gap-[4px] p-[6px] ${dragging ? 'invisible' : ''}`}
      >
        {/* Figma: the name trimmed to its cap height in a 19px box, as the job card's title. */}
        <h3 className="flex h-[19px] w-full min-w-0 items-center gap-[4px] px-[2px] pb-[2px]">
          {/* The name is the card's button, so it opens with the keyboard too. */}
          <button
            type="button"
            tabIndex={lifted ? -1 : undefined}
            onClick={(event) => {
              event.stopPropagation()
              activate(selectClick(event))
            }}
            // Shift+Space or Shift+Enter picks, as Shift-click does.
            onKeyDown={(event) => {
              if (!event.shiftKey || (event.key !== ' ' && event.key !== 'Enter')) return
              event.preventDefault()
              activate({ range: true })
            }}
            className="min-w-0 truncate text-left text-body-s leading-19_5 font-medium text-text-primary outline-none focus-visible:underline"
          >
            {name}
          </button>
          {/* Not in Figma's card: the table's New tag. */}
          {row.isNew ? <Tag label="New" color="empty" size="xs" /> : null}
        </h3>
        {row.company || row.experience ? (
          <Chip
            tone="secondary"
            label={dotted(row.company, row.experience)}
            icon={<ChipGlyph name="briefcase-solid" />}
          />
        ) : null}
        {row.country ? (
          <Chip
            fill="transparent"
            label={marketName(row.country)}
            icon={<ChipGlyph name="location-pin-solid" />}
          />
        ) : null}
        <CandidateLinks links={row.links} name={name} />
        <Chip
          fill="transparent"
          label={formatDate(row.submittedAt)}
          aria-label={`Applied ${formatDate(row.submittedAt)}`}
          icon={<ChipGlyph name="clock-solid" />}
        />
      </div>
    </article>
  )
}

// Not in Figma: a column held over, or just dropped on until the pointer
// leaves, darkens a step (the jobs board uses the status tint).
const tint = (active: boolean) => (active ? 'bg-bg-transparent-light' : 'bg-bg-transparent-lighter')

type ColumnDrop = ReturnType<BoardDrag['columnProps']>

interface StageHeaderProps {
  id: string
  stage: PipelineStage
  count: number
  active: boolean
  drop: ColumnDrop
  onSelectAll?: () => void
  onEmail?: () => void
  onExport?: () => void
}

/**
 * The top of a column: the jobs board's column header, with the stage's glyph
 * for the status icon. It sits in the board's title row, apart from the
 * column, so it can stay pinned while the cards scroll (see CandidatesBoard).
 * Its 8px top, sides and the 10px under it are the column's own padding and gap.
 */
function StageHeader({
  id,
  stage,
  count,
  active,
  drop,
  onSelectAll,
  onEmail,
  onExport,
}: StageHeaderProps) {
  const [menu, setMenu] = useState<AnchorRect | null>(null)
  return (
    <div
      id={id}
      {...drop}
      className={`w-[334px] shrink-0 rounded-t-xs-4 px-[8px] pt-[8px] pb-[10px] transition-colors ${tint(active)}`}
    >
      <div className="flex h-[32px] items-center justify-between gap-[4px] pr-[2px] pl-[10px]">
        <span className="inline-flex min-w-0 items-center gap-[3px]">
          <span className="inline-flex min-w-0 items-center gap-[6px]">
            <StageAvatar kind={stage.kind} />
            <span className="truncate text-body-xs leading-19_2 font-medium text-text-secondary">
              {stage.name}
            </span>
          </span>
          <span className="relative top-px inline-flex shrink-0 items-center gap-[3px] text-caption-s leading-16 text-text-tertiary">
            <span aria-hidden="true">·</span>
            {count}
          </span>
        </span>
        {/* Not in Figma: the jobs column's button and menu (the user's call, 31 Dec),
            with Email all, which only candidates have.
            An empty column has nobody to select or export. */}
        {onSelectAll && count > 0 ? (
          <button
            type="button"
            aria-label={`${stage.name} column actions`}
            aria-haspopup="menu"
            aria-expanded={menu !== null}
            onClick={(event) => setMenu(toAnchor(event.currentTarget.getBoundingClientRect()))}
            className={`inline-flex shrink-0 items-center justify-center rounded-xs-4 p-[6px] transition-colors hover:bg-bg-transparent-light hover:text-text-primary ${menu ? 'bg-bg-transparent-light text-text-primary' : 'text-text-secondary'}`}
          >
            <DashboardIcon name="ellipsis-horizontal-solid" size={10} />
          </button>
        ) : null}
        {menu && onSelectAll ? (
          <ColumnMenu
            label={`${stage.name} column actions`}
            anchor={menu}
            onSelectAll={onSelectAll}
            onEmail={onEmail}
            onExport={onExport}
            onClose={() => setMenu(null)}
          />
        ) : null}
      </div>
    </div>
  )
}

interface StageColumnProps {
  headerId: string
  stage: PipelineStage
  rows: ReadonlyArray<Applicant>
  selectedId: string | null
  liftedId: string | null
  dropTarget: boolean
  active: boolean
  drop: ColumnDrop
  /** Left out when the signed-in person may not move candidates. */
  cardDrag?: (id: string) => CardDrag
  onOpen: (id: string) => void
  checked: ReadonlySet<string>
  onCheck?: (id: string, options: { range: boolean }) => void
  /** Where the column shows on screen, for the drop label (see BoardDropOverlay). */
  band: () => { top: number; bottom: number }
}

/** The rest of a column: its cards, under its title (StageHeader). */
function StageColumn({
  headerId,
  stage,
  rows,
  selectedId,
  liftedId,
  dropTarget,
  active,
  drop,
  cardDrag,
  onOpen,
  checked,
  onCheck,
  band,
}: StageColumnProps) {
  return (
    <section
      aria-label={stage.name}
      aria-describedby={headerId}
      {...drop}
      className={`flex w-[334px] shrink-0 flex-col rounded-b-xs-4 px-[8px] pb-[8px] transition-colors ${tint(active)}`}
    >
      <div className="relative flex min-h-[159px] flex-1 flex-col gap-[10px]">
        {rows.map((row) => (
          <CandidateCard
            key={row.id}
            row={row}
            selected={row.id === selectedId}
            dragging={liftedId === row.id}
            onOpen={onOpen}
            checked={checked.has(row.id)}
            onCheck={onCheck}
            drag={cardDrag?.(row.id)}
          />
        ))}

        {dropTarget ? <BoardDropOverlay label="Ordered by date applied" band={band} /> : null}
      </div>
    </section>
  )
}

const NO_CHECKS: ReadonlySet<string> = new Set()

/** The cards' order on screen, column by column, for Shift-click runs. */
function boardOrder(
  rows: ReadonlyArray<Applicant>,
  stages: ReadonlyArray<PipelineStage>,
): string[] {
  return stages.flatMap((stage) =>
    rows.filter((row) => row.stageId === stage.id).map((row) => row.id),
  )
}

function CandidatesBoard({
  rows,
  stages,
  selectedId,
  onOpen,
  checked = NO_CHECKS,
  onCheck,
  onMove,
  onSelectColumn,
  onEmailColumn,
  onExportColumn,
  canDecide,
  stickyTop = 0,
}: CandidatesBoardProps) {
  const board = useBoardDrag({
    enabled: canDecide,
    onDrop: (appId, stageId) => {
      const row = rows.find((candidate) => candidate.id === appId)
      const stage = stages.find((candidate) => candidate.id === stageId)
      if (row && stage && row.stageId !== stage.id) onMove(row, stage)
    },
    onAutoScroll: () => syncScroll(columns.current, titles.current),
  })
  const lifted = board.liftedId ? rows.find((row) => row.id === board.liftedId) : undefined
  const id = useId()
  const titles = useRef<HTMLDivElement>(null)
  const columns = useRef<HTMLDivElement>(null)
  // The title row and the columns scroll sideways as one.
  useLinkedScroll(titles, columns)

  // The cards show between the pinned titles and the foot of the page's
  // scroll area (or the window).
  function band() {
    const top = titles.current?.getBoundingClientRect().bottom ?? 0
    let bottom = window.innerHeight
    for (let box = columns.current?.parentElement; box; box = box.parentElement) {
      const { overflowY } = getComputedStyle(box)
      if ((overflowY === 'auto' || overflowY === 'scroll') && box.scrollHeight > box.clientHeight) {
        bottom = Math.min(bottom, box.getBoundingClientRect().bottom)
        break
      }
    }
    return { top, bottom }
  }

  const headerId = (stage: PipelineStage) => `${id}-${stage.id}`
  const isActive = (stage: PipelineStage) => board.over === stage.id || board.landed === stage.id

  return (
    <div className="linked-scroll">
      {/* Not in Figma (the user's call, 19 Dec): the column titles stay pinned
          under the stage bar and the search while the cards scroll. A sticky
          row can't sit inside the sideways scroller (that scroller would be
          the one it sticks to), so the titles are their own row, on the
          card's background, kept in step with the columns' sideways scroll. */}
      <div
        ref={titles}
        style={{ top: stickyTop }}
        className="linked-scroll-head sticky z-[5] overflow-x-auto overscroll-x-contain bg-bg-secondary [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="linked-scroll-row flex w-max gap-[8px]">
          {stages.map((stage) => (
            <StageHeader
              key={stage.id}
              id={headerId(stage)}
              stage={stage}
              count={rows.filter((row) => row.stageId === stage.id).length}
              active={isActive(stage)}
              drop={board.columnProps(stage.id)}
              onSelectAll={onSelectColumn && (() => onSelectColumn(stage))}
              onEmail={onEmailColumn && (() => onEmailColumn(stage))}
              onExport={onExportColumn && (() => onExportColumn(stage))}
            />
          ))}
        </div>
      </div>
      {/* Columns sit side by side and the row scrolls sideways; it is as tall
          as its longest column, so every column's background reaches its last card. */}
      <div
        ref={columns}
        // No bounce at the ends: the titles can't follow one.
        className="linked-scroll-content relative overflow-x-auto overscroll-x-none pb-[8px]"
      >
        <div className="flex w-max items-stretch gap-[8px]">
          {stages.map((stage) => (
            <StageColumn
              key={stage.id}
              headerId={headerId(stage)}
              stage={stage}
              rows={rows.filter((row) => row.stageId === stage.id)}
              selectedId={selectedId}
              liftedId={board.liftedId}
              dropTarget={board.over === stage.id}
              active={isActive(stage)}
              drop={board.columnProps(stage.id)}
              cardDrag={canDecide ? (appId) => board.cardProps(appId, stage.id) : undefined}
              onOpen={onOpen}
              checked={checked}
              onCheck={onCheck}
              band={band}
            />
          ))}
        </div>
      </div>
      {board.renderLayer(
        lifted ? <CandidateCard lifted row={lifted} selected={lifted.id === selectedId} /> : null,
      )}
    </div>
  )
}

export { CandidatesBoard, boardOrder }
export type { CandidatesBoardProps }
