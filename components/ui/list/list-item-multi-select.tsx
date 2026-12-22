'use client'

import { forwardRef, type ReactNode } from 'react'

import { MaskIcon } from '../icons/mask-icon'
import { Tag, type TagColor } from '../tags/tag'

import { ListItemContent, type SubTextAlignment } from './list-item-content'
import { ROW_MOTION, ROW_SIZE, type ListItemSize } from './list-item-shared'
import { LIST_ITEM_MULTI_SELECT } from './list-item.figma'

type ListItemMultiSelectType = 'list-item' | 'tag'
type ListItemMultiSelectState = 'rest' | 'hover'

interface ListItemMultiSelectProps {
  type?: ListItemMultiSelectType
  mainText?: string
  subText?: string
  subTextAlignment?: SubTextAlignment
  withIcon?: boolean
  iconContainer?: boolean
  icon?: ReactNode
  tagLabel?: string
  /** Figma's tag is green, Large, removable. */
  tagColor?: TagColor
  /** Called by the tag's remove button. */
  onTagRemove?: () => void
  /** Figma's tag has a remove button; off where the row only picks the tag. */
  tagRemovable?: boolean
  selected?: boolean
  withCheckbox?: boolean
  /** Figma "🏗️ Height": 32 (default, 14px checkbox) or 24 (11px checkbox). */
  size?: ListItemSize
  state?: ListItemMultiSelectState
  onChange?: (selected: boolean) => void
  className?: string
}

// Figma's checkbox (Box Size 14px / 11px, Hoverable=No): checked is a filled
// box with a white check and no stroke; unchecked is an inside stroke, 1px at
// 14px and 0.5px at 11px (inset shadow, so fractional widths aren't snapped).
const BOX: Record<ListItemSize, string> = {
  32: 'size-[14px] rounded-sm-5',
  24: 'size-[11px] rounded-xs-3',
}
const UNCHECKED: Record<ListItemSize, string> = {
  32: 'shadow-[inset_0_0_0_1px_var(--color-border-selection-controls-rest)]',
  24: 'shadow-[inset_0_0_0_0.5px_var(--color-border-selection-controls-rest)]',
}

const ListItemMultiSelect = forwardRef<HTMLLIElement, ListItemMultiSelectProps>(
  function ListItemMultiSelect(
    {
      type = 'list-item',
      mainText,
      subText,
      subTextAlignment = 'none',
      withIcon = true,
      iconContainer = false,
      icon,
      tagLabel,
      tagColor = LIST_ITEM_MULTI_SELECT.tag.color,
      onTagRemove,
      tagRemovable = LIST_ITEM_MULTI_SELECT.tag.removable,
      selected = false,
      withCheckbox = true,
      size = 32,
      state = 'rest',
      onChange,
      className = '',
    },
    ref,
  ) {
    const classes = [
      'group/list-item flex w-full items-center gap-[8px] px-[6px] cursor-pointer',
      ROW_SIZE[size],
      ROW_MOTION,
      state === 'hover'
        ? 'bg-bg-transparent-light'
        : 'hover:bg-bg-transparent-light data-active:bg-bg-transparent-light',
      className,
    ].join(' ')

    const checkboxClasses = [
      // Figma: a click checks or unchecks over 100ms, ease in.
      'flex shrink-0 items-center justify-center transition-colors duration-100 ease-figma-in',
      BOX[size],
      selected ? 'bg-bg-selection-controls-selected text-text-inverted' : UNCHECKED[size],
    ].join(' ')

    return (
      <li
        ref={ref}
        role="option"
        aria-selected={selected}
        onClick={() => onChange?.(!selected)}
        className={classes}
      >
        {withCheckbox && (
          <span data-list-item-checkbox className={checkboxClasses} aria-hidden="true">
            {selected && (
              <MaskIcon
                src="/dashboard/icons/check-outline.svg"
                size={LIST_ITEM_MULTI_SELECT.checkbox[size].icon}
              />
            )}
          </span>
        )}
        {type === 'list-item' && mainText && (
          <ListItemContent
            mainText={mainText}
            subText={subText}
            subTextAlignment={subTextAlignment}
            withIcon={withIcon}
            iconContainer={iconContainer}
            icon={icon}
            size={size}
            hover={state === 'hover'}
          />
        )}
        {type === 'tag' && tagLabel && (
          <span className="flex min-w-0 flex-1 items-center gap-[8px]">
            <Tag
              label={tagLabel}
              color={tagColor}
              size={LIST_ITEM_MULTI_SELECT.tag.size}
              removable={tagRemovable}
              onRemove={onTagRemove}
            />
          </span>
        )}
      </li>
    )
  },
)

export { ListItemMultiSelect }
export type { ListItemMultiSelectProps, ListItemMultiSelectType, ListItemMultiSelectState }
