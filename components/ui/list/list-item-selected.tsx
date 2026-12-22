'use client'

import { forwardRef, type ReactNode, type MouseEventHandler } from 'react'

import { MaskIcon } from '../icons/mask-icon'
import { Tag, type TagColor } from '../tags/tag'

import { ListItemContent, type SubTextAlignment } from './list-item-content'
import { ROW_MOTION, ROW_SIZE, type ListItemSize } from './list-item-shared'
import { LIST_ITEM_SELECTED } from './list-item.figma'

type ListItemSelectedType = 'list-item' | 'tag'
type ListItemSelectedState = 'rest' | 'hover'

interface ListItemSelectedProps {
  type?: ListItemSelectedType
  mainText?: string
  subText?: string
  subTextAlignment?: SubTextAlignment
  withIcon?: boolean
  iconContainer?: boolean
  icon?: ReactNode
  /**
   * An image (an avatar) in the icon slot: Figma's slot is then 16px (the
   * avatar's wrapper in 7964:212981), as on List Item Default.
   */
  imageIcon?: boolean
  tagLabel?: string
  /** Figma's tag is green, Large, removable. */
  tagColor?: TagColor
  /** Called by the tag's remove button. */
  onTagRemove?: () => void
  selected?: boolean
  /** Figma "🏗️ Height": 32 (default) or 24. */
  size?: ListItemSize
  state?: ListItemSelectedState
  onClick?: MouseEventHandler<HTMLLIElement>
  /** For `aria-activedescendant`, when a list tracks the highlighted row. */
  id?: string
  className?: string
}

const ListItemSelected = forwardRef<HTMLLIElement, ListItemSelectedProps>(function ListItemSelected(
  {
    type = 'list-item',
    mainText,
    subText,
    subTextAlignment = 'none',
    withIcon = true,
    iconContainer = false,
    icon,
    imageIcon = false,
    tagLabel,
    tagColor = LIST_ITEM_SELECTED.tag.color,
    onTagRemove,
    selected = false,
    size = 32,
    state = 'rest',
    onClick,
    id,
    className = '',
  },
  ref,
) {
  const classes = [
    // Figma: 0/8/0/6 padding at both heights.
    'group/list-item flex w-full items-center gap-[8px] pl-[6px] pr-[8px] cursor-pointer',
    ROW_SIZE[size],
    ROW_MOTION,
    state === 'hover'
      ? 'bg-bg-transparent-light'
      : 'hover:bg-bg-transparent-light data-active:bg-bg-transparent-light',
    className,
  ].join(' ')

  const { icon: check, size: checkSize } = LIST_ITEM_SELECTED.trailing

  return (
    <li
      ref={ref}
      id={id}
      role="option"
      aria-selected={selected}
      onClick={onClick}
      className={classes}
    >
      {type === 'list-item' && mainText && (
        <ListItemContent
          mainText={mainText}
          subText={subText}
          subTextAlignment={subTextAlignment}
          withIcon={withIcon}
          iconContainer={iconContainer}
          icon={icon}
          imageIcon={imageIcon}
          size={size}
          hover={state === 'hover'}
        />
      )}
      {type === 'tag' && tagLabel && (
        <span className="flex min-w-0 flex-1 items-center">
          <Tag
            label={tagLabel}
            color={tagColor}
            size={LIST_ITEM_SELECTED.tag.size}
            removable={LIST_ITEM_SELECTED.tag.removable}
            onRemove={onTagRemove}
          />
        </span>
      )}
      {selected && (
        <span
          data-list-item-trailing
          className="inline-flex size-[14px] shrink-0 items-center justify-center text-text-secondary"
          aria-hidden="true"
        >
          <MaskIcon src={`/dashboard/icons/${check}.svg`} size={checkSize} />
        </span>
      )}
    </li>
  )
})

export { ListItemSelected }
export type { ListItemSelectedProps, ListItemSelectedType, ListItemSelectedState }
