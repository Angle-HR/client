'use client'

import { useId, useRef, useState, type DragEvent } from 'react'

import { CandidateLinks } from '@/components/applications/candidate-links'
import { formatDate } from '@/components/applications/candidates-table'
import { StageAvatar } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { dotted } from '@/components/jobs/job-status'
import { CARD_SURFACE, ChipGlyph } from '@/components/jobs/jobs-board'
import { Chip } from '@/components/ui'
import { marketName } from '@/lib/markets'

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
  /** A card dropped on another stage. */
  onMove: (row: Applicant, stage: PipelineStage) => void
  /** Whether the signed-in person may move this job's candidates. */
  canDecide: boolean
  /** How far down the page's scroll area the column titles pin: under its pinned toolbar. */
  stickyTop?: number
}

interface CandidateCardProps {
  row: Applicant
  selected: boolean
  dragging: boolean
  draggable: boolean
  onOpen: (id: string) => void
  onDragStart: (id: string) => void
  onDragEnd: () => void
}

function CandidateCard({
  row,
  selected,
  dragging,
  draggable,
  onOpen,
  onDragStart,
  onDragEnd,
}: CandidateCardProps) {
  const name = row.name || row.email

  function handleDragStart(event: DragEvent<HTMLElement>) {
    event.dataTransfer.setData('text/plain', row.id)
    event.dataTransfer.effectAllowed = 'move'
    // As on the jobs board: the browser takes the drag image first, then the
    // card turns into its placeholder.
    window.setTimeout(() => onDragStart(row.id), 0)
  }

  const surface = dragging
    ? CARD_SURFACE.placeholder
    : selected
      ? CARD_SURFACE.selected
      : CARD_SURFACE.rest

  return (
    <article
      draggable={draggable}
      aria-label={name}
      aria-current={selected ? 'true' : undefined}
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      onClick={(event) => {
        // The link chips keep their own clicks.
        if ((event.target as HTMLElement).closest('a')) return
        onOpen(row.id)
      }}
      className={`flex w-full shrink-0 cursor-pointer rounded-lg-10 bg-bg-secondary p-[4px] shadow-slots-xsmall outline-[0.5px] -outline-offset-[0.5px] transition-colors ${draggable ? 'active:cursor-grabbing' : ''} ${surface}`}
    >
      <div
        className={`flex min-w-0 flex-1 flex-col items-start gap-[4px] p-[6px] ${dragging ? 'invisible' : ''}`}
      >
        {/* Figma: the name trimmed to its cap height in a 19px box, as the job card's title. */}
        <h3 className="flex h-[19px] w-full min-w-0 items-center gap-[4px] px-[2px] pb-[2px]">
          {/* The name is the card's button, so it opens with the keyboard too. */}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onOpen(row.id)
            }}
            className="min-w-0 truncate text-left text-body-s leading-19_5 font-medium text-text-primary outline-none focus-visible:underline"
          >
            {name}
          </button>
          {row.isNew ? (
            // Not in Figma's card: the table's New pill.
            <span className="shrink-0 rounded-xs-4 bg-bg-avatar-blue px-[4px] text-caption-m leading-17_6 text-text-avatar-blue">
              New
            </span>
          ) : null}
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

/** Drag-over and drop for one stage: its title and its column both take a card. */
interface StageDrop {
  /** Whether a card from another stage is held over this one. */
  dropTarget: boolean
  onDragOver: (event: DragEvent<HTMLElement>) => void
  onDragLeave: (event: DragEvent<HTMLElement>) => void
  onDrop: (event: DragEvent<HTMLElement>) => void
}

// Not in Figma: a column held over darkens a step (the jobs board uses the status tint).
const tint = (dropTarget: boolean) =>
  dropTarget ? 'bg-bg-transparent-light' : 'bg-bg-transparent-lighter'

interface StageHeaderProps {
  id: string
  stage: PipelineStage
  count: number
  drop: StageDrop
}

/**
 * The top of a column: the jobs board's column header, with the stage's glyph
 * for the status icon. It sits in the board's title row, apart from the
 * column, so it can stay pinned while the cards scroll (see CandidatesBoard).
 * Its 8px top, sides and the 10px under it are the column's own padding and gap.
 */
function StageHeader({ id, stage, count, drop }: StageHeaderProps) {
  return (
    <div
      id={id}
      data-stage={stage.id}
      onDragOver={drop.onDragOver}
      onDragLeave={drop.onDragLeave}
      onDrop={drop.onDrop}
      className={`w-[334px] shrink-0 rounded-t-xs-4 px-[8px] pt-[8px] pb-[10px] transition-colors ${tint(drop.dropTarget)}`}
    >
      <div className="flex h-[32px] items-center gap-[4px] pr-[2px] pl-[10px]">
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
      </div>
    </div>
  )
}

interface StageColumnProps {
  headerId: string
  stage: PipelineStage
  rows: ReadonlyArray<Applicant>
  selectedId: string | null
  draggingId: string | null
  canDecide: boolean
  drop: StageDrop
  onOpen: (id: string) => void
  onDragStart: (id: string) => void
  onDragEnd: () => void
}

/** The rest of a column: its cards, under its title (StageHeader). */
function StageColumn({
  headerId,
  stage,
  rows,
  selectedId,
  draggingId,
  canDecide,
  drop,
  onOpen,
  onDragStart,
  onDragEnd,
}: StageColumnProps) {
  return (
    <section
      aria-label={stage.name}
      aria-describedby={headerId}
      data-stage={stage.id}
      onDragOver={drop.onDragOver}
      onDragLeave={drop.onDragLeave}
      onDrop={drop.onDrop}
      className={`flex w-[334px] shrink-0 flex-col rounded-b-xs-4 px-[8px] pb-[8px] transition-colors ${tint(drop.dropTarget)}`}
    >
      <div className="relative flex min-h-[159px] flex-1 flex-col gap-[10px]">
        {rows.map((row) => (
          <CandidateCard
            key={row.id}
            row={row}
            selected={row.id === selectedId}
            dragging={draggingId === row.id}
            draggable={canDecide}
            onOpen={onOpen}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          />
        ))}

        {drop.dropTarget ? (
          <div className="pointer-events-none absolute inset-0 flex items-end justify-center rounded-lg-10 border border-dashed border-border-transparent-medium bg-bg-secondary/70 pb-[24px]">
            <span className="sticky bottom-[24px] inline-flex items-center gap-[2px] rounded-sm-5 bg-bg-secondary p-[6px] text-body-xs leading-none font-medium-550 text-text-primary">
              <DashboardIcon name="arrows-up-down-solid" size={12} />
              Ordered by date applied
            </span>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function CandidatesBoard({
  rows,
  stages,
  selectedId,
  onOpen,
  onMove,
  canDecide,
  stickyTop = 0,
}: CandidatesBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overStage, setOverStage] = useState<string | null>(null)
  const dragged = rows.find((row) => row.id === draggingId)
  const id = useId()
  const titles = useRef<HTMLDivElement>(null)
  const columns = useRef<HTMLDivElement>(null)

  function endDrag() {
    setDraggingId(null)
    setOverStage(null)
  }

  // The title row and the columns scroll sideways as one: whichever moved, the other follows.
  function follow(from: HTMLDivElement | null, to: HTMLDivElement | null) {
    if (from && to && to.scrollLeft !== from.scrollLeft) to.scrollLeft = from.scrollLeft
  }

  function dropFor(stage: PipelineStage): StageDrop {
    return {
      dropTarget: draggingId !== null && overStage === stage.id && dragged?.stageId !== stage.id,
      onDragOver: (event) => {
        if (!draggingId) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setOverStage(stage.id)
      },
      onDragLeave: (event) => {
        // Moving between a stage's title and its column stays over the stage.
        const next = event.relatedTarget as Element | null
        if (next?.closest?.('[data-stage]')?.getAttribute('data-stage') === stage.id) return
        setOverStage((current) => (current === stage.id ? null : current))
      },
      onDrop: (event) => {
        event.preventDefault()
        const appId = event.dataTransfer.getData('text/plain')
        const row = rows.find((candidate) => candidate.id === appId)
        if (row && row.stageId !== stage.id) onMove(row, stage)
        endDrag()
      },
    }
  }

  const headerId = (stage: PipelineStage) => `${id}-${stage.id}`

  return (
    <div>
      {/* Not in Figma (the user's call, 19 Dec): the column titles stay pinned
          under the stage bar and the search while the cards scroll. A sticky
          row can't sit inside the sideways scroller (that scroller would be
          the one it sticks to), so the titles are their own row, on the
          card's background, kept in step with the columns' sideways scroll. */}
      <div
        ref={titles}
        onScroll={() => follow(titles.current, columns.current)}
        style={{ top: stickyTop }}
        className="sticky z-[5] overflow-x-auto overscroll-x-contain bg-bg-secondary [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex w-max gap-[8px]">
          {stages.map((stage) => (
            <StageHeader
              key={stage.id}
              id={headerId(stage)}
              stage={stage}
              count={rows.filter((row) => row.stageId === stage.id).length}
              drop={dropFor(stage)}
            />
          ))}
        </div>
      </div>
      {/* Columns sit side by side and the row scrolls sideways; it is as tall
          as its longest column, so every column's background reaches its last card. */}
      <div
        ref={columns}
        onScroll={() => follow(columns.current, titles.current)}
        className="overflow-x-auto overscroll-x-contain pb-[8px]"
      >
        <div className="flex w-max items-stretch gap-[8px]">
          {stages.map((stage) => (
            <StageColumn
              key={stage.id}
              headerId={headerId(stage)}
              stage={stage}
              rows={rows.filter((row) => row.stageId === stage.id)}
              selectedId={selectedId}
              draggingId={draggingId}
              canDecide={canDecide}
              drop={dropFor(stage)}
              onOpen={onOpen}
              onDragStart={setDraggingId}
              onDragEnd={endDrag}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

export { CandidatesBoard }
export type { CandidatesBoardProps }
