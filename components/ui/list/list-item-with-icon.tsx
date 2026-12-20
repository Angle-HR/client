'use client'

import { forwardRef, type ReactNode, type MouseEventHandler, type PointerEventHandler } from 'react'

import { MaskIcon } from '../icons/mask-icon'

import { ListItemContent, type SubTextAlignment } from './list-item-content'
import { ROW_SIZE, type ListItemSize } from './list-item-shared'
import { LIST_ITEM_WITH_ICON } from './list-item.figma'

type ListItemWithIconState = 'rest' | 'hover' | 'disabled'

interface ListItemWithIconProps {
  mainText: string
  subText?: string
  subTextAlignment?: SubTextAlignment
  withIcon?: boolean
  iconContainer?: boolean
  icon?: ReactNode
  /** Replaces Figma's trailing icon (no-symbol, 14px, text/light). */
  trailingIcon?: ReactNode
  /** Figma's "With Avatar 🅰️": a 14px avatar between the text and the trailing icon. */
  avatar?: ReactNode
  /** Figma "🏗️ Height": 32 (default) or 24. */
  size?: ListItemSize
  state?: ListItemWithIconState
  disabled?: boolean
  onClick?: MouseEventHandler<HTMLLIElement>
  onPointerEnter?: PointerEventHandler<HTMLLIElement>
  /** The row's id, e.g. so a menu can tell which row the pointer is on. */
  id?: string
  className?: string
}

const PADDING: Record<ListItemSize, string> = { 32: 'pl-[6px] pr-[8px]', 24: 'pl-[6px] pr-[5px]' }

const ListItemWithIcon = forwardRef<HTMLLIElement, ListItemWithIconProps>(function ListItemWithIcon(
  {
    mainText,
    subText,
    subTextAlignment = 'none',
    withIcon = true,
    iconContainer = false,
    icon,
    trailingIcon,
    avatar,
    size = 32,
    state,
    disabled = false,
    onClick,
    onPointerEnter,
    id,
    className = '',
  },
  ref,
) {
  const resolvedState = disabled ? 'disabled' : state || 'rest'
  const isDisabled = resolvedState === 'disabled'

  const classes = [
    'group/list-item flex w-full items-center gap-[8px]',
    ROW_SIZE[size],
    PADDING[size],
    // Figma oddity: this row's hover leaves with "Ease in" too.
    'transition-colors duration-100 ease-figma-in in-data-keyboard:duration-0',
    isDisabled ? 'pointer-events-none' : 'cursor-pointer',
    isDisabled
      ? ''
      : resolvedState === 'hover'
        ? 'bg-bg-transparent-light'
        : 'hover:bg-bg-transparent-light data-active:bg-bg-transparent-light',
    className,
  ].join(' ')

  const { icon: trailing, size: trailingSize } = LIST_ITEM_WITH_ICON.trailing

  return (
    <li
      ref={ref}
      id={id}
      role="option"
      aria-selected={false}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      onPointerEnter={disabled ? undefined : onPointerEnter}
      className={classes}
    >
      <ListItemContent
        mainText={mainText}
        subText={subText}
        subTextAlignment={subTextAlignment}
        withIcon={withIcon}
        iconContainer={iconContainer}
        icon={icon}
        size={size}
        hover={resolvedState === 'hover'}
        disabled={isDisabled}
      />
      {avatar ? (
        <span
          data-list-item-avatar
          className="inline-flex size-[14px] shrink-0 items-center justify-center"
        >
          {avatar}
        </span>
      ) : null}
      <span
        data-list-item-trailing
        className="inline-flex size-[14px] shrink-0 items-center justify-center text-text-light"
      >
        {trailingIcon || <MaskIcon src={`/dashboard/icons/${trailing}.svg`} size={trailingSize} />}
      </span>
    </li>
  )
})

export { ListItemWithIcon }
export type { ListItemWithIconProps, ListItemWithIconState }
