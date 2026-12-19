'use client'

import { forwardRef, type ReactNode, type MouseEventHandler, type PointerEventHandler } from 'react'

import { ListItemContent, type SubTextAlignment } from './list-item-content'
import { ROW_MOTION, ROW_SIZE, type ListItemSize } from './list-item-shared'

type ListItemDefaultState = 'rest' | 'hover' | 'disabled'

interface ListItemDefaultProps {
  mainText: string
  subText?: string
  subTextAlignment?: SubTextAlignment
  withIcon?: boolean
  iconContainer?: boolean
  icon?: ReactNode
  /** The icon is an image, such as an avatar: Figma sizes its slot 16px. */
  imageIcon?: boolean
  /** A leading visual (e.g. a flag) rendered before the content, outside the
   * square icon slot so non-square artwork isn't clipped. Not in Figma. */
  leadingVisual?: ReactNode
  /** Figma "🏗️ Height": 32 (default) or 24. */
  size?: ListItemSize
  danger?: boolean
  state?: ListItemDefaultState
  disabled?: boolean
  /** Reflected as aria-selected — set alongside state="hover" when this row
   * represents the current value in a listbox. */
  selected?: boolean
  onClick?: MouseEventHandler<HTMLLIElement>
  onPointerEnter?: PointerEventHandler<HTMLLIElement>
  /** The row's id, e.g. for a combobox's aria-activedescendant. */
  id?: string
  className?: string
}

const ListItemDefault = forwardRef<HTMLLIElement, ListItemDefaultProps>(function ListItemDefault(
  {
    mainText,
    subText,
    subTextAlignment = 'none',
    withIcon = true,
    iconContainer = false,
    icon,
    imageIcon = false,
    leadingVisual,
    size = 32,
    danger = false,
    state,
    disabled = false,
    selected = false,
    onClick,
    onPointerEnter,
    id,
    className = '',
  },
  ref,
) {
  const resolvedState = disabled ? 'disabled' : state || 'rest'
  const isDisabled = resolvedState === 'disabled'

  // Full literal class names — Tailwind's JIT scanner cannot see interpolated strings.
  const hoverBg = danger ? 'bg-bg-danger' : 'bg-bg-transparent-light'
  const bgClass = isDisabled
    ? ''
    : resolvedState === 'hover'
      ? hoverBg
      : danger
        ? 'hover:bg-bg-danger data-active:bg-bg-danger'
        : 'hover:bg-bg-transparent-light data-active:bg-bg-transparent-light'

  const classes = [
    // Figma: rows fill their container; 0/6 padding, 8px gap at both heights.
    'group/list-item flex w-full items-center gap-[8px] px-[6px]',
    ROW_SIZE[size],
    ROW_MOTION,
    // Figma's disabled row isn't faded: its text and icon turn text/Tetiary.
    isDisabled ? 'pointer-events-none' : 'cursor-pointer',
    bgClass,
    className,
  ].join(' ')

  return (
    <li
      ref={ref}
      id={id}
      role="option"
      aria-selected={selected}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      onPointerEnter={disabled ? undefined : onPointerEnter}
      className={classes}
    >
      {leadingVisual && <span className="inline-flex shrink-0 items-center">{leadingVisual}</span>}
      <ListItemContent
        mainText={mainText}
        subText={subText}
        subTextAlignment={subTextAlignment}
        withIcon={withIcon}
        iconContainer={iconContainer}
        icon={icon}
        imageIcon={imageIcon}
        size={size}
        hover={resolvedState === 'hover'}
        danger={danger}
        disabled={isDisabled}
      />
    </li>
  )
})

export { ListItemDefault }
export type { ListItemDefaultProps, ListItemDefaultState }
