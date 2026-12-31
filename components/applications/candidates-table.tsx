'use client'

import { useEffect, useRef, type ReactElement, type ReactNode } from 'react'

import { CandidateLinks } from '@/components/applications/candidate-links'
import {
  CandidateRowMenu,
  type RowMenuGroup,
  type RowMenuHandle,
} from '@/components/applications/candidate-row-menu'
import { StageChip } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  Checkbox,
  TABLE_PINNED_CELL,
  TABLE_PINNED_EDGE,
  TableLeadCell,
  TableRow,
  TableTitle,
  Tag,
} from '@/components/ui'
import { useLinkedScroll } from '@/components/ui/shared/use-linked-scroll'
import { HoverTooltip } from '@/components/ui/tooltip'
import { findStage, stageText } from '@/lib/applications/stages'
import { formatDate } from '@/lib/dates'
import { marketName } from '@/lib/markets'
import { selectClick } from '@/lib/selection'

import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage } from '@/lib/applications/pipeline'

const cellText = 'text-body-xs leading-19_2 font-medium text-text-secondary'

/**
 * Column widths from the design (ATS/Candidate table). Experience, Company and
 * Link come from list fields only the local mock sends so far; a row without
 * them leaves the cell empty.
 */
const COLUMNS = [
  // 180px on a phone (not in Figma), so the pinned column leaves room for the others.
  { label: 'Candidate', className: 'min-w-[261px] flex-1 max-sm:min-w-[180px]' },
  { label: 'Stage', className: 'w-[124px]' },
  { label: 'Applied on', className: 'w-[110px]' },
  { label: 'Location', className: 'w-[130px]' },
  { label: 'Experience', className: 'w-[140px]' },
  { label: 'Company', className: 'w-[100px]' },
  { label: 'Link', className: 'w-[120px]' },
] as const

/** Every column with its gaps and the row's sides: less than this and the table scrolls sideways. */
const MIN_WIDTH = 'min-w-[1055px] max-sm:min-w-[974px]'

interface CandidatesTableProps {
  rows: Applicant[]
  stages: ReadonlyArray<PipelineStage>
  selectedId: string | null
  /** The rows ticked for a bulk move. */
  checked: ReadonlySet<string>
  /** The rows the signed-in person starred (kept in the browser, see lib/applications/starred). */
  starred?: ReadonlySet<string>
  /** A row ticked or unticked. `range` is true when Shift was held, to tick the run from the last one. */
  onCheck: (id: string, options: { range: boolean }) => void
  onOpen: (id: string, tab?: 'communications' | 'notes', action?: 'compose' | 'schedule') => void
  /** A stage picked from a row's menu. */
  onPick: (row: Applicant, stage: PipelineStage) => void
  /** Opens the add-a-stage form from a row's Move to stage; left out when the person cannot manage stages. */
  onAddStage?: () => void
  /** Opens their contract's page. */
  onContract?: (row: Applicant) => void
  onToggleFollow: (row: Applicant) => void
  onDownloadCv: (row: Applicant) => void
  /** Whether the signed-in person may move or disqualify this job's applications. */
  canDecide: boolean
  /** Only an admin may move someone back from Hired. */
  isAdmin?: boolean
  /** With several ticked: what a ticked row's menu does to all of them. */
  menuGroup?: RowMenuGroup
  /**
   * While rows are ticked: the selection bar, drawn over the header row in
   * place of its titles (they stay for screen readers), so the rows never move.
   */
  selection?: ReactNode
  /** The header's checkbox: `true` ticks every row shown, `false` unticks them all. */
  onCheckAll?: (all: boolean) => void
  /** How far down the page's scroll area the header row pins (under the pinned toolbar). */
  stickyTop?: number
}

const NO_STARS: ReadonlySet<string> = new Set()

/**
 * One mark after a candidate's name. Not in Figma: the name on hover, since a
 * dot or an icon alone doesn't say what it means.
 */
function RowMark({ icon, label, tint }: { icon: string; label: string; tint: string }) {
  return (
    // Not in Figma (the user's call, 20 Dec): hovering a mark names it in our Tooltip.
    <HoverTooltip label={label} className="shrink-0">
      <span role="img" aria-label={label} className={`inline-flex ${tint}`}>
        <DashboardIcon name={icon} size={10} />
      </span>
    </HoverTooltip>
  )
}

/** The applicants of the job: one row each, and a click on a row opens its overview. */
function CandidatesTable({
  rows,
  stages,
  selectedId,
  checked,
  starred = NO_STARS,
  onCheck,
  onOpen,
  onPick,
  onAddStage,
  onContract,
  onToggleFollow,
  onDownloadCv,
  canDecide,
  isAdmin = false,
  menuGroup,
  selection,
  onCheckAll,
  stickyTop = 0,
}: CandidatesTableProps): ReactElement {
  const shiftHeld = useRef(false)
  // Each row's ··· menu, so a right-click on the row can open it.
  const menus = useRef(new Map<string, RowMenuHandle>())
  const head = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  // The header row and the rows scroll sideways as one.
  useLinkedScroll(head, body)
  // Marks the table while columns are under the pinned first one, for its
  // edge line. Set on the element, so a scroll doesn't render every row again.
  const table = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const content = body.current
    if (!content) return
    const mark = () => table.current?.toggleAttribute('data-scrolled', content.scrollLeft > 0)
    content.addEventListener('scroll', mark, { passive: true })
    return () => content.removeEventListener('scroll', mark)
  }, [])
  const titles = selection ? 'opacity-0' : ''
  const anyChecked = rows.some((row) => checked.has(row.id))
  const allChecked = anyChecked && rows.every((row) => checked.has(row.id))

  return (
    <div className="flex flex-col">
      {selection ? (
        // Over the header row and pinned with it. It starts after the
        // header's checkbox, which stays clickable. 31px: the row's content
        // above its 1px line, so the count centres with the checkbox and titles.
        <div
          style={{ top: stickyTop }}
          // On a phone the actions don't fit, so they scroll sideways in the slot.
          className="sticky z-[3] -mb-[31px] ml-[33px] h-[31px] w-fit max-w-[calc(100%-33px)] self-start overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {selection}
        </div>
      ) : null}
      <div
        ref={table}
        role="table"
        aria-label="Candidates"
        className="linked-scroll group/table flex flex-col"
      >
        {/* Not in Figma (the user's call, 20 Dec): the header row stays pinned
            under the stage bar and the search while the rows scroll. A sticky
            row can't sit inside the sideways scroller (that scroller would be
            the one it sticks to), so it's its own scroller, on the card's
            background (the row's fill is see-through), kept in step with the
            rows' sideways scroll. */}
        <div
          role="rowgroup"
          ref={head}
          // Nothing in it takes focus, so Chrome would make the scroller a tab stop.
          tabIndex={-1}
          style={{ top: stickyTop }}
          // The line under it is drawn over the row, not as the row's border, so
          // the pinned cell reaches the bottom and nothing shows through there.
          className="linked-scroll-head sticky z-[2] overflow-x-auto overscroll-x-contain bg-bg-secondary outline-none after:pointer-events-none after:sticky after:left-0 after:z-[2] after:-mt-px after:block after:h-px after:bg-border-transparent-light after:content-[''] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {/* Figma Table/Candidates-Title (9616:457301): 32px, a line under it only. */}
          <div
            role="row"
            className={`group/table-head linked-scroll-row flex h-[32px] ${MIN_WIDTH} items-center gap-[2px] bg-bg-transparent-lighter px-[12px] [--table-row-pad:12px]`}
          >
            {/* Figma Table/Candidates-Title (9616:457301): the 17px checkbox at
              0% opacity (Hoverable), then the label, so "Candidate" starts 33px
              in, over the names. Figma puts its box 2px in, 2px left of the
              rows' boxes; hidden, that didn't show. Now it shows, so it sits
              flush, in line with the rows' boxes (the user's call, 20 Dec), and
              the label is 4px on, as a row's name is. The checkbox shows on
              hover, as a row's does, and stays while any row is ticked:
              part-ticked (Figma has no such header; the user's reference)
              when some are, ticked when all are. */}
            <span
              role="columnheader"
              className={`${COLUMNS[0].className} ${TABLE_PINNED_CELL} linked-scroll-pinned flex h-full shrink-0 items-center gap-[4px] pr-[2px] pb-px after:shadow-none! ${cellText}`}
            >
              {onCheckAll && rows.length > 0 ? (
                <span
                  className={`inline-flex shrink-0 transition-opacity duration-[50ms] ease-figma-out group-hover/table-head:duration-[20ms] group-hover/table-head:ease-figma-in ${anyChecked ? 'opacity-100' : 'opacity-0 group-hover/table-head:opacity-100 has-focus-visible:opacity-100'}`}
                >
                  <Checkbox
                    size={11}
                    aria-label={allChecked ? 'Clear selection' : 'Select all candidates'}
                    checked={allChecked ? true : anyChecked ? 'indeterminate' : false}
                    // Part-ticked ticks the rest; ticked unticks them all.
                    onChange={() => onCheckAll(!allChecked)}
                  />
                </span>
              ) : (
                <span aria-hidden className="size-[17px] shrink-0" />
              )}
              <span className={titles}>{COLUMNS[0].label}</span>
              {/* The selection bar runs across the column's edge, so no line there. */}
              {selection ? null : (
                <span aria-hidden="true" className={`${TABLE_PINNED_EDGE} bottom-px`} />
              )}
            </span>
            {COLUMNS.slice(1).map((column) => (
              <span
                key={column.label}
                role="columnheader"
                className={`${column.className} shrink-0 px-[12px] pb-px ${cellText} ${titles}`}
              >
                {column.label}
              </span>
            ))}
            {/* Over the rows' ··· buttons. Figma draws a ··· here too, which did
                nothing, so it's gone (the user's call, 22 Dec); the width stays
                so the columns line up. */}
            <span role="columnheader" className={`w-[32px] shrink-0 ${titles}`}>
              <span className="sr-only">Actions</span>
            </span>
          </div>
        </div>
        <div
          role="rowgroup"
          ref={body}
          // `relative` for the same reason as the page's scroller, sideways.
          // The scroll padding keeps a link reached with Tab clear of the pinned column.
          // No bounce at the ends: the header can't follow one.
          className="linked-scroll-content relative flex scroll-pl-[273px] flex-col overflow-x-auto overscroll-x-none max-sm:scroll-pl-[192px]"
        >
          <div className={`flex flex-col ${MIN_WIDTH}`}>
            {rows.map((row) => {
              const stage = findStage(stages, row.stageId)
              const isChecked = checked.has(row.id)
              const open = row.id === selectedId
              const name = row.name || row.email
              return (
                // Figma Table/Candidates-Item, List (9598:455262): hover and ticked
                // fills, and the checkbox only on hover or when ticked.
                <TableRow
                  key={row.id}
                  layout="candidates"
                  selected={isChecked}
                  // The checkbox's change event doesn't carry Shift, so the click
                  // before it notes it. Shift would also stretch the page's text
                  // selection to the click.
                  onClickCapture={(event) => {
                    shiftHeld.current = event.shiftKey
                  }}
                  onMouseDown={(event) => {
                    if (event.shiftKey) event.preventDefault()
                  }}
                  onClick={(event) => {
                    // Controls inside the row keep their own clicks.
                    if ((event.target as HTMLElement).closest('button, a, input, label')) return
                    // Shift-click ticks the run from the last ticked row to this one.
                    const pick = selectClick(event)
                    if (pick) onCheck(row.id, pick)
                    else onOpen(row.id)
                  }}
                  // A right-click, or a two-finger click on a trackpad, opens the
                  // row's ··· menu at the pointer in place of the browser's.
                  // Links keep theirs.
                  onContextMenu={(event) => {
                    if ((event.target as HTMLElement).closest('a, input')) return
                    event.preventDefault()
                    menus.current.get(row.id)?.openAt(event.clientX, event.clientY)
                  }}
                  // Not in Figma: the row open in the side panel keeps the hover fill.
                  className={`cursor-pointer ${open && !isChecked ? 'bg-bg-transparent-light' : ''}`}
                  aria-current={open || undefined}
                >
                  <TableLeadCell
                    pinned
                    selected={isChecked}
                    control={
                      <Checkbox
                        size={11}
                        aria-label={`Select ${name}`}
                        checked={isChecked}
                        onChange={() => onCheck(row.id, { range: shiftHeld.current })}
                      />
                    }
                  >
                    <TableTitle
                      width="hug"
                      onClick={(event) => {
                        const pick = selectClick(event)
                        if (pick) onCheck(row.id, pick)
                        else onOpen(row.id)
                      }}
                    >
                      {name}
                    </TableTitle>
                    {/* Figma Table/Candidates-Item, List (9598:455262, updated in
                  12607:517252): after the name, 4px apart, New as an Empty
                  xSmall tag, then Starred and Following as 10px solid icons. No
                  other tags in the row. */}
                    {row.isNew ? <Tag label="New" color="empty" size="xs" /> : null}
                    {starred.has(row.id) ? (
                      <RowMark icon="star-solid" label="Starred" tint="text-text-tags-fuchsia" />
                    ) : null}
                    {row.followed ? (
                      <RowMark
                        icon="user-check-solid"
                        label="Following"
                        tint="text-text-tags-blue"
                      />
                    ) : null}
                  </TableLeadCell>
                  <div role="cell" className="flex w-[124px] shrink-0 items-center px-[10px]">
                    {stage ? (
                      <StageChip kind={stage.kind} name={stageText(stage, row.offerStatus)} />
                    ) : null}
                  </div>
                  <div role="cell" className={`w-[110px] shrink-0 px-[12px] ${cellText}`}>
                    {formatDate(row.submittedAt)}
                  </div>
                  <div role="cell" className={`w-[130px] shrink-0 truncate px-[12px] ${cellText}`}>
                    {row.country ? marketName(row.country) : null}
                  </div>
                  <div role="cell" className={`w-[140px] shrink-0 truncate px-[12px] ${cellText}`}>
                    {row.experience}
                  </div>
                  <div role="cell" className={`w-[100px] shrink-0 truncate px-[12px] ${cellText}`}>
                    {row.company}
                  </div>
                  {/* Figma Table/Link-item: 12px in each side. */}
                  <div role="cell" className="flex w-[120px] shrink-0 items-center px-[12px]">
                    <CandidateLinks links={row.links} name={name} />
                  </div>
                  <div role="cell" className="flex w-[32px] shrink-0 items-center justify-center">
                    <CandidateRowMenu
                      ref={(handle) => {
                        if (handle) menus.current.set(row.id, handle)
                        else menus.current.delete(row.id)
                      }}
                      row={row}
                      stages={stages}
                      onView={() => onOpen(row.id)}
                      onContract={onContract && (() => onContract(row))}
                      onPick={(stage) => onPick(row, stage)}
                      onAddStage={onAddStage}
                      onAddNote={() => onOpen(row.id, 'notes')}
                      onCompose={() => onOpen(row.id, 'communications', 'compose')}
                      onSchedule={() => onOpen(row.id, 'communications', 'schedule')}
                      onToggleFollow={() => onToggleFollow(row)}
                      onDownloadCv={() => onDownloadCv(row)}
                      canDecide={canDecide}
                      isAdmin={isAdmin}
                      group={isChecked ? menuGroup : undefined}
                    />
                  </div>
                </TableRow>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export { CandidatesTable, formatDate }
export type { CandidatesTableProps }
