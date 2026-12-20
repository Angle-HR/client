'use client'

import { forwardRef, type MouseEventHandler } from 'react'

import { showFullTextIfTruncated } from '../shared/overflow-title'

import { ListItemCheckMark } from './list-item-check-mark'

type ListItemProdState = 'rest' | 'hover' | 'disabled'

interface ListItemProdProps {
  /** Figma "✏️ Title" (Body/L Medium, text/primary). */
  title?: string
  /** Figma "✏️ Sub-text" (Body/M Regular, text/secondary). */
  subText?: string
  showTitle?: boolean
  showSubtext?: boolean
  /** Figma "Show number #️⃣": the 24px number box at the start. */
  showNumber?: boolean
  /** The number in that box (Mono/Caption/M Medium). */
  number?: string | number
  /** Figma "show check mark": a 12px green check-circle after the title. */
  showCheckMark?: boolean
  /** Pins a Figma state (for docs and tests). */
  state?: ListItemProdState
  disabled?: boolean
  onClick?: MouseEventHandler<HTMLLIElement>
  className?: string
}

/**
 * A numbered two-line row. Figma: 🖱️ List Item/Prod (9312:558407).
 * Values in list-item.figma.ts (LIST_ITEM_PROD).
 */
const ListItemProd = forwardRef<HTMLLIElement, ListItemProdProps>(function ListItemProd(
  {
    title = 'Suggested Address:',
    subText = 'Address',
    showTitle = true,
    showSubtext = true,
    showNumber = true,
    number = 1,
    showCheckMark = false,
    state,
    disabled = false,
    onClick,
    className = '',
  },
  ref,
) {
  const resolved = disabled ? 'disabled' : state || 'rest'
  const isDisabled = resolved === 'disabled'

  const classes = [
    'group/list-item flex w-full items-start rounded-xl-14 p-[8px]',
    // Figma: hover fades in and out over 100ms, ease out both ways.
    'transition-colors duration-100 ease-figma-out in-data-keyboard:duration-0',
    isDisabled ? 'pointer-events-none' : 'cursor-pointer',
    isDisabled
      ? ''
      : resolved === 'hover'
        ? 'bg-bg-transparent-light'
        : 'hover:bg-bg-transparent-light data-active:bg-bg-transparent-light',
    className,
  ].join(' ')

  return (
    <li
      ref={ref}
      role="option"
      aria-selected={false}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className={classes}
    >
      {showNumber && (
        <span
          data-list-item-number
          className="flex size-[24px] shrink-0 items-center justify-center"
        >
          {/* Figma oddity: the number stays text/secondary when disabled. */}
          <span className="mono-caption-m-medium text-trim-cap text-text-secondary">{number}</span>
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-[14px] pt-[6px] pr-[8px] pb-[7px] pl-[8px]">
        {showTitle && (
          <span className="flex h-[12px] min-w-0 items-center gap-[2px]">
            <span
              className={`text-body-l text-trim-cap truncate-cap font-medium ${isDisabled ? 'text-text-tertiary' : 'text-text-primary'}`}
              onPointerEnter={showFullTextIfTruncated}
            >
              {title}
            </span>
            {/* Figma overrides the icon's default black to text/Success, in
                every state. */}
            {showCheckMark && <ListItemCheckMark />}
          </span>
        )}
        {showSubtext && (
          <span className="flex h-[10px] min-w-0 items-center gap-[2px]">
            <span
              className={`text-body-m text-trim-cap font-regular truncate-cap ${isDisabled ? 'text-text-light' : 'text-text-secondary'}`}
              onPointerEnter={showFullTextIfTruncated}
            >
              {subText}
            </span>
          </span>
        )}
      </span>
    </li>
  )
})

export { ListItemProd }
export type { ListItemProdProps, ListItemProdState }
