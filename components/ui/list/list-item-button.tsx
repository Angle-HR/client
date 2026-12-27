'use client'

import { forwardRef, type ReactNode, type MouseEventHandler, type Ref } from 'react'

import { Tag, type TagColor } from '../tags/tag'

import { ListItemContent, type SubTextAlignment } from './list-item-content'
import { ROW_MOTION, ROW_SIZE, type ListItemSize } from './list-item-shared'
import { LIST_ITEM_BUTTON } from './list-item.figma'

type ListItemButtonType = 'list-item' | 'tag'
type ListItemButtonCount = 'one' | 'two' | 'three'
type ListItemButtonState = 'rest' | 'hover' | 'disabled'

interface ListItemButtonProps {
  type?: ListItemButtonType
  /** How many trailing buttons Figma shows ("⦿ Button"). */
  button?: ListItemButtonCount
  mainText?: string
  subText?: string
  subTextAlignment?: SubTextAlignment
  withIcon?: boolean
  iconContainer?: boolean
  icon?: ReactNode
  tagLabel?: string
  /** Figma's tag is green, Large, removable. */
  tagColor?: TagColor
  onTagRemove?: () => void
  /** Figma "Always display Button": show the buttons at rest, not only on hover. */
  alwaysShowButton?: boolean
  /** 24px IconButtons: Figma uses variant "light" for one, "light-w-hover" for two or three. */
  trailingButton?: ReactNode
  trailingButton2?: ReactNode
  trailingButton3?: ReactNode
  /** Figma "🏗️ Height": 32 (default) or 24. */
  size?: ListItemSize
  state?: ListItemButtonState
  /** Not in Figma. */
  disabled?: boolean
  onClick?: MouseEventHandler<HTMLElement>
  /**
   * Not in Figma, where it is only drawn: what the row is in the page. `option`
   * (default) is a row of a listbox; `link` opens `href`; `button` runs
   * `onClick`; `static` shows a value and does nothing, so it has no hover.
   * `row` runs `onClick` from anywhere on the row and can hold its own
   * controls (a grip in the icon slot, toggles as trailing buttons), which a
   * `button` can't: an unseen button covers the row under them. With `href`
   * the cover is a link instead, as for a contact row with a Copy button.
   */
  as?: 'option' | 'link' | 'button' | 'static' | 'row'
  /** For `as="row"`: the covering button's name, e.g. "Edit Location". Defaults to the main text. */
  rowLabel?: string
  href?: string
  /** For `as="link"`: `_blank` opens a new tab, safely. */
  target?: '_blank'
  className?: string
}

const PADDING: Record<ListItemSize, string> = { 32: 'pl-[6px] pr-[4px]', 24: 'pl-[6px] pr-[1px]' }

const ListItemButton = forwardRef<HTMLElement, ListItemButtonProps>(function ListItemButton(
  {
    type = 'list-item',
    button = 'one',
    mainText = '',
    subText,
    subTextAlignment = 'none',
    withIcon = true,
    iconContainer = false,
    icon,
    tagLabel,
    tagColor = LIST_ITEM_BUTTON.tag.color,
    onTagRemove,
    alwaysShowButton = false,
    trailingButton,
    trailingButton2,
    trailingButton3,
    size = 32,
    state,
    disabled = false,
    onClick,
    as = 'option',
    rowLabel,
    href,
    target,
    className = '',
  },
  ref,
) {
  const resolvedState = disabled ? 'disabled' : state || 'rest'

  const classes = [
    'group/list-item flex w-full items-center gap-[8px] cursor-pointer',
    ROW_SIZE[size],
    PADDING[size],
    ROW_MOTION,
    // Not in Figma: Button rows have no disabled state there.
    resolvedState === 'disabled' ? 'opacity-40 pointer-events-none' : '',
    resolvedState === 'hover'
      ? 'bg-bg-transparent-light'
      : as === 'static'
        ? 'cursor-default'
        : 'hover:bg-bg-transparent-light data-active:bg-bg-transparent-light',
    // Not in Figma: keyboard focus on a link or button row shows the hover fill.
    as === 'link' || as === 'button'
      ? 'text-left outline-none focus-visible:bg-bg-transparent-light'
      : '',
    as === 'row' ? 'relative has-[>[data-row-cover]:focus-visible]:bg-bg-transparent-light' : '',
    className,
  ].join(' ')

  // Figma shows the buttons on hover (or always). They fade rather than
  // disappear so keyboard users can still tab to them. A click's focus doesn't
  // count: the button would stay once the pointer has left.
  const buttonVisibility =
    alwaysShowButton || resolvedState === 'hover'
      ? 'opacity-100'
      : 'opacity-0 group-hover/list-item:opacity-100 group-data-active/list-item:opacity-100 has-focus-visible:opacity-100 transition-opacity duration-100 ease-figma-out group-hover/list-item:ease-figma-in in-data-keyboard:duration-0'

  const buttons = [
    trailingButton,
    button !== 'one' ? trailingButton2 : null,
    button === 'three' ? trailingButton3 : null,
  ].filter(Boolean)

  const content = (
    <>
      {type === 'tag' && tagLabel ? (
        <span className="flex min-w-0 flex-1 items-center">
          <Tag
            label={tagLabel}
            color={tagColor}
            size={LIST_ITEM_BUTTON.tag.size}
            removable={LIST_ITEM_BUTTON.tag.removable}
            onRemove={onTagRemove}
          />
        </span>
      ) : (
        <ListItemContent
          mainText={mainText}
          subText={subText}
          subTextAlignment={subTextAlignment}
          withIcon={withIcon}
          iconContainer={iconContainer}
          icon={icon}
          size={size}
          hover={resolvedState === 'hover'}
        />
      )}
      {buttons.length > 0 && (
        <span
          data-list-item-buttons
          className={`relative inline-flex shrink-0 items-center gap-[2px] ${buttonVisibility}`}
        >
          {buttons.map((b, i) => (
            <span key={i} className="inline-flex size-[24px] items-center justify-center">
              {b}
            </span>
          ))}
        </span>
      )}
    </>
  )

  return (
    <>
      {as === 'link' ? (
        <a
          ref={ref as Ref<HTMLAnchorElement>}
          href={href}
          target={target}
          rel={target === '_blank' ? 'noopener noreferrer' : undefined}
          aria-disabled={disabled || undefined}
          onClick={disabled ? undefined : onClick}
          className={classes}
        >
          {content}
        </a>
      ) : as === 'button' ? (
        <button
          ref={ref as Ref<HTMLButtonElement>}
          type="button"
          disabled={disabled}
          onClick={onClick}
          className={classes}
        >
          {content}
        </button>
      ) : as === 'row' ? (
        <div ref={ref as Ref<HTMLDivElement>} className={classes}>
          {/* The row's own action, under the grip and buttons (they're positioned
              after it, so they stay on top and take their own clicks). */}
          {href ? (
            <a
              data-row-cover
              href={disabled ? undefined : href}
              target={target}
              rel={target === '_blank' ? 'noopener noreferrer' : undefined}
              aria-label={rowLabel ?? mainText}
              aria-disabled={disabled || undefined}
              onClick={disabled ? undefined : onClick}
              className="absolute inset-0 cursor-pointer rounded-[inherit] outline-none"
            />
          ) : (
            <button
              type="button"
              data-row-cover
              aria-label={rowLabel ?? mainText}
              disabled={disabled}
              onClick={onClick}
              className="absolute inset-0 cursor-pointer rounded-[inherit] outline-none"
            />
          )}
          {content}
        </div>
      ) : as === 'static' ? (
        <div ref={ref as Ref<HTMLDivElement>} className={classes}>
          {content}
        </div>
      ) : (
        <li
          ref={ref as Ref<HTMLLIElement>}
          role="option"
          aria-selected={false}
          aria-disabled={disabled}
          onClick={disabled ? undefined : onClick}
          className={classes}
        >
          {content}
        </li>
      )}
    </>
  )
})

export { ListItemButton }
export type { ListItemButtonProps, ListItemButtonType, ListItemButtonCount, ListItemButtonState }
