'use client'

import {
  forwardRef,
  type ReactNode,
  type MouseEventHandler,
  type PointerEventHandler,
  type Ref,
} from 'react'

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
  /** The slot's size in px for something other than Figma's icons (see ListItemContent). */
  iconSize?: number
  /** A leading visual (e.g. a flag) rendered before the content, outside the
   * square icon slot so non-square artwork isn't clipped. Not in Figma. */
  leadingVisual?: ReactNode
  /** A 14px visual at the row's end, e.g. a count. Not in Figma: Default rows
   * have no end slot (the With Icon row's avatar slot is the model). */
  trailingVisual?: ReactNode
  /** Figma "🏗️ Height": 32 (default) or 24. */
  size?: ListItemSize
  danger?: boolean
  state?: ListItemDefaultState
  disabled?: boolean
  /** Reflected as aria-selected — set alongside state="hover" when this row
   * represents the current value in a listbox. */
  selected?: boolean
  onClick?: MouseEventHandler<HTMLElement>
  onPointerEnter?: PointerEventHandler<HTMLElement>
  /**
   * Not in Figma, where it is only drawn: `option` (default) is a row of a
   * listbox; `button` is a row on its own that runs `onClick`, such as the
   * candidate panel's Next up.
   */
  as?: 'option' | 'button'
  /**
   * For `as="button"`: the row opens a list, and whether it's open. The hover
   * fill stays while it is, as Figma draws the event form's call provider.
   */
  expanded?: boolean
  /** The row's id, e.g. for a combobox's aria-activedescendant. */
  id?: string
  className?: string
}

const ListItemDefault = forwardRef<HTMLElement, ListItemDefaultProps>(function ListItemDefault(
  {
    mainText,
    subText,
    subTextAlignment = 'none',
    withIcon = true,
    iconContainer = false,
    icon,
    imageIcon = false,
    iconSize,
    leadingVisual,
    trailingVisual,
    size = 32,
    danger = false,
    state,
    disabled = false,
    selected = false,
    onClick,
    onPointerEnter,
    as = 'option',
    expanded,
    id,
    className = '',
  },
  ref,
) {
  const resolvedState = disabled ? 'disabled' : state || (expanded ? 'hover' : 'rest')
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
    // Not in Figma: keyboard focus on a button row shows the hover fill.
    as === 'button' ? 'text-left outline-none focus-visible:bg-bg-transparent-light' : '',
    className,
  ].join(' ')

  const content = (
    <>
      {leadingVisual && <span className="inline-flex shrink-0 items-center">{leadingVisual}</span>}
      <ListItemContent
        mainText={mainText}
        subText={subText}
        subTextAlignment={subTextAlignment}
        withIcon={withIcon}
        iconContainer={iconContainer}
        icon={icon}
        imageIcon={imageIcon}
        iconSize={iconSize}
        size={size}
        hover={resolvedState === 'hover'}
        danger={danger}
        disabled={isDisabled}
      />
      {trailingVisual ? (
        <span
          data-list-item-trailing
          className="inline-flex size-[14px] shrink-0 items-center justify-center"
        >
          {trailingVisual}
        </span>
      ) : null}
    </>
  )

  if (as === 'button')
    return (
      <button
        ref={ref as Ref<HTMLButtonElement>}
        id={id}
        type="button"
        aria-haspopup={expanded === undefined ? undefined : 'listbox'}
        aria-expanded={expanded}
        disabled={disabled}
        onClick={onClick}
        onPointerEnter={onPointerEnter}
        className={classes}
      >
        {content}
      </button>
    )

  return (
    <li
      ref={ref as Ref<HTMLLIElement>}
      id={id}
      role="option"
      aria-selected={selected}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      onPointerEnter={disabled ? undefined : onPointerEnter}
      className={classes}
    >
      {content}
    </li>
  )
})

export { ListItemDefault }
export type { ListItemDefaultProps, ListItemDefaultState }
