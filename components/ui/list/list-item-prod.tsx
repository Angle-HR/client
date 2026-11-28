'use client'

import { forwardRef, type MouseEventHandler } from 'react'

import { MaskIcon } from '../icons/mask-icon'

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
  /** Figma "show check mark": a 12px check-circle after the title. */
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
    'transition-colors duration-100 ease-figma-out hover:ease-figma-in',
    isDisabled ? 'pointer-events-none' : 'cursor-pointer',
    isDisabled
      ? ''
      : resolved === 'hover'
        ? 'bg-bg-transparent-light'
        : 'hover:bg-bg-transparent-light',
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
            >
              {title}
            </span>
            {showCheckMark && (
              <span
                data-list-item-check
                className="inline-flex size-[12px] shrink-0 items-center justify-center text-black"
                aria-hidden="true"
              >
                <MaskIcon src="/dashboard/icons/check-circle-solid.svg" size={12} />
              </span>
            )}
          </span>
        )}
        {showSubtext && (
          <span className="flex h-[10px] min-w-0 items-center gap-[2px]">
            <span
              className={`text-body-m text-trim-cap font-regular truncate-cap ${isDisabled ? 'text-text-light' : 'text-text-secondary'}`}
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
