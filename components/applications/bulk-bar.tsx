'use client'

import { useCallback, useRef, useState, type ReactElement } from 'react'

import { MoveToMenu } from '@/components/applications/move-to-menu'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor } from '@/components/jobs/floating'
import { IconButton, ListItemDefault, TextButton } from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'

import type { MoveToOption } from '@/components/applications/move-to-menu'
import type { AnchorRect } from '@/components/jobs/floating'
import type { PipelineStage } from '@/lib/applications/pipeline'

/** Who the ▾ beside the checkbox ticks. */
type SelectGroup = 'all' | 'new' | 'starred' | 'followed' | 'none'

const GROUPS: ReadonlyArray<{ key: SelectGroup; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'New applicants' },
  { key: 'starred', label: 'Starred' },
  { key: 'followed', label: 'Following' },
  { key: 'none', label: 'None' },
]

/** "5 new applicants selected": the count says which group was ticked. */
const GROUP_WORDS: Partial<Record<SelectGroup, (count: number) => string>> = {
  new: (count) => (count === 1 ? 'new applicant' : 'new applicants'),
  starred: () => 'starred',
  followed: () => 'followed',
}

interface BulkBarProps {
  count: number
  /** The group they were ticked with, while everyone ticked is from it. */
  group?: SelectGroup
  options: MoveToOption[]
  pending: boolean
  /** The person can't move, email or disqualify this job's candidates. */
  disabled: boolean
  onPick: (stage: PipelineStage) => void
  onClear: () => void
  onSelect: (group: SelectGroup) => void
  onEmail: () => void
  onDisqualify: () => void
  /** Everyone ticked is followed already, so the menu offers Unfollow. */
  allFollowed: boolean
  onFollow: (follow: boolean) => void
  allStarred: boolean
  /** Left out until it's known whose stars they are. */
  onStar?: (star: boolean) => void
  /** `header`: over the table's header row, after its checkbox.
   * `toolbar`: in the grid's search row, 12px after the search box. */
  place?: 'header' | 'toolbar'
}

/** The bar's icon buttons are as tall and as round as its Text buttons (22px, 4px corners), not Figma's 24 and 7. */
const ICON_BUTTON = 'h-[22px]! w-[22px]! rounded-xs-4!'

/** An icon button and the short list under it. */
function BarMenu({
  label,
  icon,
  iconSize,
  width,
  disabled = false,
  rows,
}: {
  label: string
  icon: string
  iconSize: number
  width: number
  disabled?: boolean
  rows: ReadonlyArray<{ label: string; icon?: string; onClick: () => void }>
}): ReactElement {
  const trigger = useRef<HTMLButtonElement>(null)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const close = useCallback(() => setAnchor(null), [])
  return (
    <>
      <IconButton
        ref={trigger}
        variant="tertiary"
        size="sm"
        // Open, it keeps its hover look, as Move to does.
        className={`${ICON_BUTTON} aria-expanded:border-border-btn-default-tet-hover aria-expanded:bg-bg-btn-default-tet-hover`}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        disabled={disabled}
        icon={<DashboardIcon name={icon} size={iconSize} />}
        onClick={(event) =>
          setAnchor(anchor ? null : toAnchor(event.currentTarget.getBoundingClientRect()))
        }
      />
      {anchor ? (
        <Floating
          anchor={anchor}
          place={(size) => ({ top: anchor.bottom + 4, left: clampLeft(anchor.left, size.width) })}
          inside={[trigger]}
          returnFocus={() => trigger.current}
          onClose={close}
        >
          <FloatingInput width={width} listProps={{ 'aria-label': label }}>
            <FloatingInputSection>
              {rows.map((row) => (
                <ListItemDefault
                  key={row.label}
                  withIcon={Boolean(row.icon)}
                  icon={row.icon ? <DashboardIcon name={row.icon} size={14} /> : undefined}
                  mainText={row.label}
                  onClick={() => {
                    close()
                    row.onClick()
                  }}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

/**
 * Shown in the candidates table's header row while rows are ticked, in place
 * of the column titles, so the rows never move (in grid view, beside the
 * search box, for the same reason). Not in Figma: its only bulk-selection
 * design is the jobs table's floating Table/SelectionToolbar (7075:115583).
 * The order is the user's (22 Dec): after the header's checkbox, ▾ to tick a
 * group, the count and ✕ to clear it; then Move to, Email, Disqualify and ⋯.
 * The words are wrapped Text buttons, as the bar's Filter and Sort are.
 */
function BulkBar({
  count,
  group,
  options,
  pending,
  disabled,
  onPick,
  onClear,
  onSelect,
  onEmail,
  onDisqualify,
  allFollowed,
  onFollow,
  allStarred,
  onStar,
  place = 'header',
}: BulkBarProps): ReactElement {
  const [open, setOpen] = useState(false)
  const blocked = disabled || pending
  // As tall as Move to (its chevron makes it 22px), so the hover fills line up.
  const textButton = {
    size: 'sm',
    wrapped: true,
    underline: 'never',
    className: 'h-[22px]',
  } as const
  return (
    <div
      role="region"
      aria-label="Selected candidates"
      // Over the table's header row: its 31px above the row's line, centred
      // with the checkbox. Beside the grid's search: 32px. `w-max`: it never
      // squeezes; on a phone the place it sits in scrolls sideways.
      className={`flex w-max items-center gap-[12px] ${place === 'header' ? 'h-[31px] pr-[12px]' : 'h-[32px] pr-[12px] pl-[8px]'}`}
    >
      <div className="flex items-center gap-[2px]">
        <BarMenu
          label="Select candidates"
          icon="chevron-down-solid"
          iconSize={10}
          width={178}
          disabled={pending}
          rows={GROUPS.map((group) => ({ label: group.label, onClick: () => onSelect(group.key) }))}
        />
        <p
          aria-live="polite"
          className="text-body-xs leading-19_2 font-medium whitespace-nowrap text-text-secondary"
        >
          {[count, group && GROUP_WORDS[group]?.(count), 'selected'].filter(Boolean).join(' ')}
        </p>
        <IconButton
          variant="tertiary"
          size="sm"
          className={ICON_BUTTON}
          aria-label="Clear selection"
          icon={<DashboardIcon name="x-mark-solid" size={12} />}
          onClick={onClear}
        />
      </div>
      <div className="flex items-center gap-[2px]">
        <MoveToMenu
          open={open}
          onOpenChange={setOpen}
          options={options}
          onPick={onPick}
          // Just the stages: no header or Add new stage (the user's call, 20 Dec).
          stagesOnly
          disabled={blocked}
          variant="text"
          align="start"
        />
        <TextButton {...textButton} aria-haspopup="dialog" disabled={blocked} onClick={onEmail}>
          Email
        </TextButton>
        <TextButton
          {...textButton}
          aria-haspopup="dialog"
          disabled={blocked}
          onClick={onDisqualify}
        >
          Disqualify
        </TextButton>
        <BarMenu
          label="More actions"
          icon="ellipsis-horizontal-solid"
          iconSize={12}
          width={178}
          disabled={pending}
          rows={[
            {
              label: allFollowed ? 'Unfollow' : 'Follow',
              icon: allFollowed ? 'user-minus-solid' : 'user-plus-solid',
              onClick: () => onFollow(!allFollowed),
            },
            ...(onStar
              ? [
                  {
                    label: allStarred ? 'Remove star' : 'Star',
                    icon: allStarred ? 'star-outline' : 'star-solid',
                    onClick: () => onStar(!allStarred),
                  },
                ]
              : []),
          ]}
        />
      </div>
    </div>
  )
}

export { BulkBar }
export type { BulkBarProps, SelectGroup }
