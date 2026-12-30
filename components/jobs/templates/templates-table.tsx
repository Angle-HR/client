'use client'

import { useRef, useState, type CSSProperties } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { useBoardDrag } from '@/components/jobs/board-drag'
import { dotted, formatPostedDate } from '@/components/jobs/job-status'
import { ChipGlyph } from '@/components/jobs/jobs-board'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import {
  Checkbox,
  Chip,
  TABLE_COLUMNS,
  Table,
  TableActionCell,
  TableCell,
  TableColumnLabels,
  TableGroup,
  TableGroupHeader,
  TableLeadCell,
  TableMoreButton,
  TableRow,
  TableTitle,
} from '@/components/ui'
import { VISIBILITY_ICON } from '@/lib/jobs/templates'
import { selectClick } from '@/lib/selection'

import type { GroupMeta } from '@/components/jobs/job-status'
import type { JobTemplate, TemplateGroup, TemplateGroupKey } from '@/lib/jobs/templates'

/**
 * The list view of the Templates tab: Pinned, then Others (Figma: "Job
 * Template and secondary action", 8928:518336, its List frame 8914:462970).
 * Built from the design system's Table, as the jobs list is, and it behaves
 * the same way:
 *
 * - A click on a row opens the template to edit, as Edit in its menu does.
 *   Not in Figma, which shows no click on a row; the user asked (20 Dec) for
 *   template rows to work as job rows, where a click opens the job.
 * - Shift-click, or Shift on the checkbox, ticks the run from the last ticked row.
 * - A right-click, or a two-finger click on a trackpad, opens the row's ···
 *   menu at the pointer.
 * - A row dragged to the other group pins or unpins it; a ticked row brings the
 *   other ticked templates (not in Figma, as on the jobs list).
 */

/** `range` is true when Shift was held, to extend from the last selection. */
type SelectTemplate = (id: string, options: { range: boolean }) => void
/** `atPoint`: opened by a right-click, so the anchor is the pointer. */
type OpenTemplateMenu = (id: string, anchor: DOMRect, atPoint?: boolean) => void

const TEMPLATE_GROUP_META: Record<TemplateGroupKey, GroupMeta> = {
  pinned: {
    label: 'Pinned',
    icon: 'pin-solid',
    iconClass: 'text-fuchsia-4',
    tintClass: 'bg-fuchsia-4/10',
    hoverTintClass: 'hover:bg-fuchsia-4/10',
  },
  others: {
    label: 'Others',
    icon: 'ellipsis-horizontal-solid',
    iconClass: 'text-text-secondary',
    tintClass: 'bg-bg-transparent-lighter',
    hoverTintClass: 'hover:bg-bg-transparent-lighter',
  },
}

/** `tintClass` as a colour, for the rows' pinned cells (TABLE_PINNED_CELL). */
const GROUP_TINT = {
  pinned: { '--table-tint': 'color-mix(in oklab, var(--color-fuchsia-4) 10%, transparent)' },
  others: { '--table-tint': 'var(--bg-transparent-lighter)' },
} as Record<TemplateGroupKey, CSSProperties>

interface TemplatesTableProps {
  groups: TemplateGroup[]
  selectedIds: ReadonlySet<string>
  /** The template whose menu is open, so its row keeps its hover look. */
  menuTemplateId: string | null
  onSelect: SelectTemplate
  onOpenMenu: OpenTemplateMenu
  /** A plain click on the row. */
  onOpen: (id: string) => void
  /** Rows dropped on the other group. Unset, rows can't be dragged. */
  onMove?: (ids: string[], pinned: boolean) => void
}

function CreatorChip({ template }: { template: JobTemplate }) {
  return (
    <Chip
      fill="transparent"
      tone="secondary"
      label={template.createdBy.name}
      icon={<PersonAvatar person={template.createdBy} />}
      className="max-w-full min-w-0"
    />
  )
}

/** The copy that follows the pointer while rows are dragged (after the jobs list; not in Figma). */
function TemplateDragPill({ template, count }: { template: JobTemplate; count: number }) {
  const meta = TEMPLATE_GROUP_META[template.pinned ? 'pinned' : 'others']
  return (
    <div className="flex h-[32px] max-w-[320px] items-center gap-[6px] rounded-lg-10 bg-bg-primary px-[10px] shadow-md outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium">
      <span className={`inline-flex shrink-0 ${meta.iconClass}`}>
        <DashboardIcon name={meta.icon} size={14} />
      </span>
      <span className="truncate text-body-s leading-19_5 font-medium text-text-primary">
        {count > 1 ? `${count} templates` : template.title}
      </span>
    </div>
  )
}

const [createdBy, visibility, timesUsed, lastUsed] = TABLE_COLUMNS.templates

type RowDrag = ReturnType<ReturnType<typeof useBoardDrag>['cardProps']>

function TemplateRow({
  template,
  selected,
  menuOpen,
  onSelect,
  onOpenMenu,
  onOpen,
  drag,
}: {
  template: JobTemplate
  selected: boolean
  menuOpen: boolean
  onSelect: SelectTemplate
  onOpenMenu: OpenTemplateMenu
  onOpen: (id: string) => void
  drag?: RowDrag
}) {
  // The checkbox's change event does not carry modifier keys, so the click
  // that precedes it records whether Shift was down.
  const shiftHeld = useRef(false)

  return (
    <TableRow
      selected={selected}
      // Shift would also stretch the page's text selection to the click.
      onMouseDown={(event) => {
        if (event.shiftKey) event.preventDefault()
      }}
      onClick={(event) => {
        // Checkboxes and menus on the row keep their own clicks.
        if ((event.target as HTMLElement).closest('button, input, label, a')) return
        const pick = selectClick(event)
        if (pick) onSelect(template.id, pick)
        else onOpen(template.id)
      }}
      onContextMenu={(event) => {
        if ((event.target as HTMLElement).closest('a, input')) return
        event.preventDefault()
        onOpenMenu(template.id, new DOMRect(event.clientX, event.clientY, 0, 0), true)
      }}
      {...drag}
      // Dragging the row would otherwise select its text.
      className={`cursor-pointer ${drag ? 'select-none' : ''}`}
    >
      <TableLeadCell
        pinned
        width="lead"
        selected={selected}
        control={
          <span
            className="inline-flex"
            onClickCapture={(event) => {
              shiftHeld.current = event.shiftKey
            }}
          >
            <Checkbox
              size={11}
              checked={selected}
              onChange={() => onSelect(template.id, { range: shiftHeld.current })}
              aria-label={`Select ${template.title}`}
            />
          </span>
        }
      >
        <TableTitle
          onClick={(event) => {
            const pick = selectClick(event)
            if (pick) onSelect(template.id, pick)
            else onOpen(template.id)
          }}
        >
          {template.title}
        </TableTitle>
      </TableLeadCell>
      <TableCell fill>
        <Chip
          tone="secondary"
          label={dotted(template.department, template.employmentType)}
          icon={<ChipGlyph name="user-group-solid" />}
        />
      </TableCell>
      <TableCell width={createdBy.width}>
        <CreatorChip template={template} />
      </TableCell>
      <TableCell width={visibility.width}>
        <Chip
          fill="transparent"
          label={template.visibility}
          icon={<ChipGlyph name={VISIBILITY_ICON[template.visibility]} />}
        />
      </TableCell>
      <TableCell width={timesUsed.width} text={template.timesUsed} />
      <TableCell width={lastUsed.width} text={formatPostedDate(template.lastUsedAt)} />
      <TableActionCell>
        <TableMoreButton
          label={`More actions for ${template.title}`}
          open={menuOpen}
          onOpen={(anchor) => onOpenMenu(template.id, anchor)}
        />
      </TableActionCell>
    </TableRow>
  )
}

function TemplatesTable({
  groups,
  selectedIds,
  menuTemplateId,
  onSelect,
  onOpenMenu,
  onOpen,
  onMove,
}: TemplatesTableProps) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<TemplateGroupKey>>(new Set())
  // A ticked row brings the other ticked templates with it.
  const movingIds = (id: string) =>
    selectedIds.has(id) && selectedIds.size > 1 ? [...selectedIds] : [id]
  const board = useBoardDrag({
    onDrop: (id, group) => onMove?.(movingIds(id), group === 'pinned'),
    enabled: Boolean(onMove),
    // The pointer sits 16px into the pill, level with its middle.
    grabAt: { x: 16, y: 16 },
    fitContent: true,
  })
  const lifted = board.liftedId
    ? groups.flatMap((group) => group.templates).find((t) => t.id === board.liftedId)
    : undefined

  function toggleGroup(key: TemplateGroupKey) {
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    // Not in Figma (the user's call, 22 Dec): in a narrow window the table scrolls
    // sideways and the titles stay in place, as the candidates' names do.
    <Table aria-label="Job templates" pinned="templates">
      {groups.map((group, index) => {
        const isCollapsed = collapsed.has(group.key)
        const active = board.over === group.key || board.landed === group.key
        return (
          <TableGroup
            key={group.key}
            {...(onMove ? board.columnProps(group.key) : {})}
            // The same wash for the pinned titles, which paint their own background.
            style={active ? GROUP_TINT[group.key] : undefined}
            className={`flex flex-col transition-colors ${active ? TEMPLATE_GROUP_META[group.key].tintClass : ''}`}
          >
            <TableGroupHeader
              pinned
              type={group.key === 'pinned' ? 'template-pinned' : 'template-others'}
              label={TEMPLATE_GROUP_META[group.key].label}
              count={group.templates.length}
              collapsed={isCollapsed}
              columns={index === 0 ? <TableColumnLabels columns={TABLE_COLUMNS.templates} /> : null}
              onToggle={() => toggleGroup(group.key)}
              // Held over or just dropped on: the header in its Hover tint.
              state={active ? 'hover' : undefined}
            />
            {isCollapsed
              ? null
              : group.templates.map((template) => (
                  <TemplateRow
                    key={template.id}
                    template={template}
                    selected={selectedIds.has(template.id)}
                    menuOpen={menuTemplateId === template.id}
                    onSelect={onSelect}
                    onOpenMenu={onOpenMenu}
                    onOpen={onOpen}
                    drag={onMove ? board.cardProps(template.id, group.key) : undefined}
                  />
                ))}
          </TableGroup>
        )
      })}
      {board.renderLayer(
        lifted ? <TemplateDragPill template={lifted} count={movingIds(lifted.id).length} /> : null,
      )}
    </Table>
  )
}

export { CreatorChip, TEMPLATE_GROUP_META, TemplatesTable }
export type { OpenTemplateMenu, SelectTemplate, TemplatesTableProps }
