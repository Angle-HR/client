'use client'

import { type MouseEvent } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { BoardDropOverlay, useBoardDrag } from '@/components/jobs/board-drag'
import { GroupLabel, formatPostedDate } from '@/components/jobs/job-status'
import { CARD_SURFACE, ChipGlyph } from '@/components/jobs/jobs-board'
import { Chip } from '@/components/ui'

import { CreatorChip, TEMPLATE_GROUP_META } from './templates-table'

import type { OpenTemplateMenu, SelectTemplate } from './templates-table'
import type { JobTemplate, TemplateGroup, TemplateGroupKey } from '@/lib/jobs/templates'

/**
 * The grid view of the Templates tab: a Pinned and an Others column (Figma's
 * Grid frame, 8928:546892). It works as the jobs board does: a click opens the
 * template, Shift-click picks cards, a right-click opens the template's menu,
 * and a card dragged to the other column pins or unpins it (not in Figma).
 */

interface TemplatesBoardProps {
  groups: TemplateGroup[]
  selectedIds: ReadonlySet<string>
  /** The column whose ··· menu is open. */
  menuColumn: TemplateGroupKey | null
  /** The card whose menu is open, so it keeps its hover look. */
  menuTemplateId: string | null
  onSelect: SelectTemplate
  onOpen: (id: string) => void
  onOpenMenu: OpenTemplateMenu
  onOpenColumnMenu: (key: TemplateGroupKey, anchor: DOMRect) => void
  onMove: (id: string, pinned: boolean) => void
}

type CardDrag = ReturnType<ReturnType<typeof useBoardDrag>['cardProps']>

type TemplateCardProps =
  | {
      template: JobTemplate
      selected: boolean
      /** Its slot while it is in hand: the placeholder. */
      dragging: boolean
      anySelected: boolean
      menuOpen: boolean
      onSelect: SelectTemplate
      onOpen: (id: string) => void
      onOpenMenu: OpenTemplateMenu
      drag: CardDrag
      lifted?: false
    }
  | {
      /** The copy that follows the pointer: no handlers, Hover state. */
      lifted: true
      template: JobTemplate
      selected: boolean
    }

function TemplateCard(props: TemplateCardProps) {
  const { template, selected } = props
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
      className={`flex min-w-0 flex-1 flex-col items-start gap-[4px] p-[6px] ${live?.dragging ? 'invisible' : ''}`}
    >
      <h3 className="flex h-[19px] w-full items-center px-[2px] pb-[2px]">
        {live ? (
          // The card's own control, as on a job card: Enter opens, Space picks.
          <button
            type="button"
            aria-pressed={selected}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                live.onOpen(template.id)
              } else if (event.key === ' ') {
                event.preventDefault()
                live.onSelect(template.id, {
                  range: event.shiftKey && live.anySelected && !selected,
                })
              }
            }}
            // A button clicks on Space's keyup; the keydown above already picked.
            onKeyUp={(event) => {
              if (event.key === ' ') event.preventDefault()
            }}
            className="min-w-0 cursor-grab truncate text-left text-body-s leading-19_5 font-medium text-text-primary outline-none"
          >
            {template.title}
          </button>
        ) : (
          <span className="truncate text-body-s leading-19_5 font-medium text-text-primary">
            {template.title}
          </span>
        )}
      </h3>
      <CreatorChip template={template} />
      <Chip
        tone="secondary"
        label={template.visibility}
        icon={<ChipGlyph name="user-group-solid" />}
      />
      <Chip
        fill="transparent"
        label={String(template.timesUsed)}
        aria-label={`Used ${template.timesUsed} times`}
        icon={<ChipGlyph name="clock-solid" />}
      />
      <Chip
        fill="transparent"
        label={formatPostedDate(template.lastUsedAt)}
        aria-label={`Last used ${formatPostedDate(template.lastUsedAt)}`}
        icon={<ChipGlyph name="clock-solid" />}
      />
    </div>
  )

  if (props.lifted) return <div className={className}>{content}</div>
  const { onSelect, onOpen, onOpenMenu, drag } = props
  // Shift picks: a run from the last picked card, or this card alone when
  // nothing is picked yet; a picked card is unpicked.
  const pick = () => onSelect(template.id, { range: props.anySelected && !selected })

  return (
    <article
      aria-label={template.title}
      onMouseDown={(event: MouseEvent<HTMLElement>) => {
        if (event.shiftKey) event.preventDefault()
      }}
      onClick={(event) => {
        const target = event.target as HTMLElement
        if (!event.currentTarget.contains(target)) return
        const control = target.closest('button, a, input, label')
        if (control && !control.matches('h3 > button')) return
        if (event.shiftKey) pick()
        else onOpen(template.id)
      }}
      // A right-click, or a two-finger click on a trackpad, opens the
      // template's menu at the pointer; the keyboard's menu key, just inside.
      onContextMenu={(event) => {
        event.preventDefault()
        const card = event.currentTarget.getBoundingClientRect()
        const keyed = event.clientX === 0 && event.clientY === 0
        onOpenMenu(
          template.id,
          new DOMRect(
            keyed ? card.left + 12 : event.clientX,
            keyed ? card.top + 12 : event.clientY,
            0,
            0,
          ),
          true,
        )
      }}
      {...drag}
      className={`${className} cursor-grab`}
    >
      {content}
    </article>
  )
}

function TemplatesBoard({
  groups,
  selectedIds,
  menuColumn,
  menuTemplateId,
  onSelect,
  onOpen,
  onOpenMenu,
  onOpenColumnMenu,
  onMove,
}: TemplatesBoardProps) {
  const board = useBoardDrag({ onDrop: (id, column) => onMove(id, column === 'pinned') })
  const lifted = board.liftedId
    ? groups.flatMap((group) => group.templates).find((t) => t.id === board.liftedId)
    : undefined

  return (
    // Scroller and row of columns are separate, as on the jobs board, so a
    // long column's background reaches its last card.
    <div className="min-h-0 flex-1 overflow-auto overscroll-none px-[8px] pb-[8px]">
      <div className="flex min-h-full w-max items-stretch gap-[8px]">
        {groups.map((group) => {
          const meta = TEMPLATE_GROUP_META[group.key]
          const active = board.over === group.key || board.landed === group.key
          const menuOpen = menuColumn === group.key
          return (
            <section
              key={group.key}
              aria-label={meta.label}
              {...board.columnProps(group.key)}
              className={`flex w-[334px] shrink-0 flex-col gap-[10px] rounded-xs-4 p-[8px] transition-colors ${active ? meta.tintClass : 'bg-bg-transparent-lighter'}`}
            >
              {/* Sticks to the top while the cards scroll, as on the jobs board (not in Figma). */}
              <header className="sticky top-0 z-[2] shrink-0 bg-bg-secondary">
                <div
                  className={`flex h-[32px] items-center justify-between gap-[4px] pr-[2px] pl-[10px] transition-colors ${active ? meta.tintClass : `bg-bg-transparent-lighter ${meta.hoverTintClass}`}`}
                >
                  <span className="inline-flex items-center gap-[3px]">
                    <GroupLabel meta={meta} gapClass="gap-[6px]" />
                    <span className="relative top-px inline-flex items-center gap-[3px] text-caption-s leading-16 text-text-tertiary">
                      <span aria-hidden="true">·</span>
                      {group.templates.length}
                    </span>
                  </span>
                  {/* Figma's ··· on the column (8928:546892), with the jobs board's column menu behind it. */}
                  <button
                    type="button"
                    aria-label={`${meta.label} column actions`}
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    onClick={(event) =>
                      onOpenColumnMenu(group.key, event.currentTarget.getBoundingClientRect())
                    }
                    className={`inline-flex items-center justify-center rounded-xs-4 p-[6px] transition-colors hover:bg-bg-transparent-light hover:text-text-primary ${menuOpen ? 'bg-bg-transparent-light text-text-primary' : 'text-text-secondary'}`}
                  >
                    <DashboardIcon name="ellipsis-horizontal-solid" size={10} />
                  </button>
                </div>
              </header>
              <div className="relative flex min-h-[159px] flex-1 flex-col gap-[10px]">
                {group.templates.map((template) => (
                  <TemplateCard
                    key={template.id}
                    template={template}
                    selected={selectedIds.has(template.id)}
                    dragging={board.liftedId === template.id}
                    anySelected={selectedIds.size > 0}
                    menuOpen={menuTemplateId === template.id}
                    onSelect={onSelect}
                    onOpen={onOpen}
                    onOpenMenu={onOpenMenu}
                    drag={board.cardProps(template.id, group.key)}
                  />
                ))}
                {board.over === group.key ? (
                  // Not in Figma: the column's order is set by when each was last used.
                  <BoardDropOverlay label="Ordered by last used" />
                ) : null}
              </div>
            </section>
          )
        })}
      </div>
      {board.renderLayer(
        lifted ? (
          <TemplateCard lifted template={lifted} selected={selectedIds.has(lifted.id)} />
        ) : null,
      )}
    </div>
  )
}

export { TemplatesBoard }
export type { TemplatesBoardProps }
