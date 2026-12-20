'use client'

import { useState, type ReactElement } from 'react'

import { MoveToMenu } from '@/components/applications/move-to-menu'
import { TextButton } from '@/components/ui'

import type { MoveToOption } from '@/components/applications/move-to-menu'
import type { PipelineStage } from '@/lib/applications/pipeline'

interface BulkBarProps {
  count: number
  options: MoveToOption[]
  pending: boolean
  disabled: boolean
  onPick: (stage: PipelineStage) => void
  /** Opens the add-a-stage form; omitted when the person cannot manage stages. */
  onAddStage?: () => void
  onClear: () => void
  /** `header`: over the table's header row, the count where "Candidate" starts.
   * `toolbar`: in the grid's search row, 12px after the search box. */
  place?: 'header' | 'toolbar'
}

/**
 * Shown in the candidates table's header row while rows are ticked, in place
 * of the column titles, so the rows never move (in grid view, beside the
 * search box, for the same reason): how many, Move to for all of them, and
 * Clear selection. Not in Figma: its only bulk-selection design is the jobs
 * table's floating Table/SelectionToolbar (7075:115583). Move to and Clear
 * selection are wrapped Text buttons, as the bar's Filter and Sort are (the
 * user's call, 20 Dec), and the count is in the header's label text, where
 * "Candidate" starts (the table places the bar 33px in, after its checkbox).
 */
function BulkBar({
  count,
  options,
  pending,
  disabled,
  onPick,
  onAddStage,
  onClear,
  place = 'header',
}: BulkBarProps): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <div
      role="region"
      aria-label="Selected candidates"
      // 6px, plus the wrapped button's own 6px, keeps 12px between the count
      // and "Move to"; the two buttons sit 2px apart, as Filter and Sort do.
      // Over the table's header row: its 31px above the row's line, centred
      // with the checkbox and titles. Beside the grid's search: 32px.
      className={`flex items-center gap-[6px] ${place === 'header' ? 'h-[31px] pr-[12px]' : 'h-[32px] pl-[12px]'}`}
    >
      <p
        aria-live="polite"
        className="text-body-xs leading-19_2 font-medium whitespace-nowrap text-text-secondary"
      >
        {count} selected
      </p>
      <div className="flex items-center gap-[2px]">
        <MoveToMenu
          open={open}
          onOpenChange={setOpen}
          options={options}
          onPick={onPick}
          onAddStage={onAddStage}
          disabled={disabled || pending}
          variant="text"
          align="start"
        />
        {/* As tall as Move to (its chevron makes it 22px), so their hover fills line up. */}
        <TextButton size="sm" wrapped underline="never" className="h-[22px]" onClick={onClear}>
          Clear selection
        </TextButton>
      </div>
    </div>
  )
}

export { BulkBar }
export type { BulkBarProps }
