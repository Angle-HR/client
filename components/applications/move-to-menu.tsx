'use client'

import {
  useCallback,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
} from 'react'

import { StageAvatar } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, toAnchor, underOrOver } from '@/components/jobs/floating'
import { Button, ListItemDefault, TextButton } from '@/components/ui'
import { FloatingHeader, FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'

import type { AnchorRect } from '@/components/jobs/floating'
import type { PipelineStage } from '@/lib/applications/pipeline'

interface MoveToOption {
  stage: PipelineStage
  enabled: boolean
}

interface MoveToMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  options: MoveToOption[]
  onPick: (stage: PipelineStage) => void
  /** Opens the add-a-stage form; omitted when the person cannot manage stages. */
  onAddStage?: () => void
  disabled: boolean
  /**
   * The trigger. The panel's Move to is Primary blue in Figma (10670:729554);
   * the list's selection bar uses Secondary, as the buttons in Figma's
   * Table/SelectionToolbar (7075:115583) do. `text`: a wrapped Text button,
   * as the bar's Filter and Sort are (the selection bar, by the user's call on 20 Dec).
   */
  variant?: 'primary' | 'secondary' | 'text'
  /** The edge the list lines up with: the trigger's right (the panel's) or its left (the selection bar's). */
  align?: 'end' | 'start'
  /**
   * Just the stages: no "Move to stage" header with Back, and no Add new stage
   * (the selection bar's, the user's call on 20 Dec). Escape or a click
   * outside still closes it.
   */
  stagesOnly?: boolean
}

const WIDTH = 190
// Not in Figma: how far below the trigger the list opens.
const GAP = 4

/**
 * The Move to button and its list (`MoveToStagePanel`): the candidate panel's
 * Primary Move to, and the selection bar's.
 */
function MoveToMenu({
  open,
  onOpenChange,
  options,
  onPick,
  onAddStage,
  disabled,
  variant = 'primary',
  align = 'end',
  stagesOnly = false,
}: MoveToMenuProps): ReactElement {
  const trigger = useRef<HTMLButtonElement>(null)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  const choose = (action: () => void) => {
    close()
    action()
  }

  const toggle = (event: MouseEvent<HTMLElement>) => {
    if (open) {
      close()
      return
    }
    setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))
    onOpenChange(true)
  }

  return (
    <>
      {variant === 'text' ? (
        <TextButton
          ref={trigger}
          size="sm"
          wrapped
          underline="never"
          // A chevron, not the filled triangle the Primary button has (the user's call, 20 Dec).
          iconRight={<DashboardIcon name="chevron-down-solid" size={10} />}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          onClick={toggle}
        >
          Move to
        </TextButton>
      ) : (
        <Button
          ref={trigger}
          variant={variant}
          accent={variant === 'primary' ? 'blue' : 'default'}
          size="sm"
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          iconSuffix={<DashboardIcon name="chev-down-solid" size={14} />}
          onClick={toggle}
        >
          Move to
        </Button>
      )}
      {open && anchor ? (
        <Floating
          anchor={anchor}
          place={(size) =>
            underOrOver(anchor, size, {
              gap: GAP,
              left: align === 'end' ? anchor.right - size.width : anchor.left,
            })
          }
          inside={[trigger]}
          returnFocus={() => trigger.current}
          onClose={close}
        >
          <MoveToStagePanel
            options={options}
            onPick={(stage) => choose(() => onPick(stage))}
            onAddStage={onAddStage ? () => choose(onAddStage) : undefined}
            onBack={stagesOnly ? undefined : close}
          />
        </Floating>
      ) : null}
    </>
  )
}

interface MoveToStagePanelProps {
  options: MoveToOption[]
  onPick: (stage: PipelineStage) => void
  /** Opens the add-a-stage form; omitted when the person cannot manage stages. */
  onAddStage?: () => void
  /**
   * The header's Back. Left out, the panel is just the stages, with no header
   * and no Add new stage (the selection bar's, the user's call on 20 Dec).
   */
  onBack?: () => void
  /** A row to highlight when it opens, for a panel opened from the keyboard. */
  initialActiveId?: string
  /** Ids for the stage rows, so a caller can name one in `initialActiveId`. */
  rowId?: (stage: PipelineStage) => string
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void
  /**
   * Add new stage under the stages even with no header: the row menu's list
   * beside it has no Back but keeps Add new stage. On whenever there's a Back.
   */
  withAddStage?: boolean
  /**
   * Not in Figma: the jobs menu's rows (28px, 14px icons) and the given
   * width, for the row menu's list beside it (the user's call, 21 Dec).
   */
  menuRows?: { width: number; className: string }
}

/**
 * The "Move to stage" panel: a small header with Back, the job's stages with
 * the ones this application cannot reach disabled, a line, then Add new
 * stage. Figma 11311:249926 (and 11747:1028505): Inputs/Floating Input ↕️,
 * 190px. Its rows are 24px List Item/Default with the 14px stage avatar.
 * Older frames draw Interview with a phone; the newest has the calendar, as
 * the Stage column does, so that's used here. The panel's Move to and the
 * table row's ··· menu both open it.
 */
function MoveToStagePanel({
  options,
  onPick,
  onAddStage,
  onBack,
  initialActiveId,
  rowId,
  onKeyDown,
  withAddStage = Boolean(onBack),
  menuRows,
}: MoveToStagePanelProps): ReactElement {
  const stagesOnly = !onBack
  const rowSize = menuRows ? 32 : 24
  return (
    <FloatingInput
      width={menuRows?.width ?? WIDTH}
      header={
        stagesOnly ? undefined : (
          <FloatingHeader
            size="small"
            navigation="back"
            title="Move to stage"
            onNavigate={onBack}
          />
        )
      }
      listProps={{ 'aria-label': 'Move to stage' }}
      initialActiveId={initialActiveId}
      onKeyDown={onKeyDown}
    >
      <FloatingInputSection border={withAddStage}>
        {options.map((option) => (
          <ListItemDefault
            key={option.stage.id}
            id={rowId?.(option.stage)}
            size={rowSize}
            icon={<StageAvatar kind={option.stage.kind} />}
            iconSize={14}
            mainText={option.stage.name}
            disabled={!option.enabled}
            onClick={() => onPick(option.stage)}
            className={menuRows?.className}
          />
        ))}
      </FloatingInputSection>
      {withAddStage ? (
        <FloatingInputSection>
          <ListItemDefault
            size={rowSize}
            icon={<DashboardIcon name="plus-solid" size={menuRows ? 14 : 13} />}
            mainText="Add new stage"
            disabled={!onAddStage}
            onClick={() => onAddStage?.()}
            className={menuRows?.className}
          />
        </FloatingInputSection>
      ) : null}
    </FloatingInput>
  )
}

export { MoveToMenu, MoveToStagePanel }
export type { MoveToMenuProps, MoveToOption, MoveToStagePanelProps }
