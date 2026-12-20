'use client'

import { showFullTextIfTruncated } from '../shared/overflow-title'

import type { ListItemSize } from './list-item.figma'
import type { ReactNode } from 'react'

type SubTextAlignment = 'none' | 'left' | 'right'

interface ListItemContentProps {
  mainText: string
  subText?: string
  subText2?: string
  subText3?: string
  subTextAlignment?: SubTextAlignment
  withIcon?: boolean
  iconContainer?: boolean
  icon?: ReactNode
  /** The icon is an image, such as an avatar: Figma sizes its slot 16px. */
  imageIcon?: boolean
  /**
   * The slot's size in px for something other than one of Figma's icons, such
   * as the 14px stage avatar in Move to stage: Figma's wrapper hugs it.
   */
  iconSize?: number
  /** Figma "🏗️ Height": the icon is 14px in a 32px row and 13px in a 24px row. */
  size?: ListItemSize
  /** Destructive styling: main text + icon render in text/Error. */
  danger?: boolean
  /** The row's disabled look: text and icon text/Tetiary (color/red/9 when danger). */
  disabled?: boolean
  /** Pins the hover look (the row's state="hover"): icon text/Secondary. */
  hover?: boolean
  /**
   * The main text's style. Figma's component uses Body/S (13px); an instance
   * can override it to Body/xS (12px), as the person hover card does.
   */
  mainTextStyle?: MainTextStyle
  className?: string
}

type MainTextStyle = 'body-s' | 'body-xs'

const MAIN_TEXT: Record<MainTextStyle, string> = {
  'body-s': 'text-body-s',
  'body-xs': 'text-body-xs',
}

// Values from list-item.figma.ts (LIST_ITEM_SIZES, LIST_ITEM_CONTENT).
const ICON_BOX: Record<ListItemSize, string> = { 32: 'size-[14px]', 24: 'size-[13px]' }
const ICON_CONTAINER: Record<ListItemSize, string> = {
  32: 'size-[24px] p-[5px] rounded-sm-7 bg-bg-transparent-light',
  24: 'size-[15px] p-[1px] rounded-sm-5 bg-bg-transparent-light',
}

function tone(danger: boolean, disabled: boolean) {
  if (danger) return disabled ? 'text-red-9' : 'text-text-error'
  return disabled ? 'text-text-tertiary' : ''
}

function ListItemContent({
  mainText,
  subText,
  subText2,
  subText3,
  subTextAlignment = 'none',
  withIcon = true,
  iconContainer = false,
  icon,
  imageIcon = false,
  iconSize,
  size = 32,
  danger = false,
  disabled = false,
  hover = false,
  mainTextStyle = 'body-s',
  className = '',
}: ListItemContentProps) {
  const toned = tone(danger, disabled)
  // Hover keeps the text text/Secondary; only the icon darkens (Tetiary → Secondary).
  const iconColour =
    toned ||
    (hover && 'text-text-secondary') ||
    'text-text-tertiary group-hover/list-item:text-text-secondary group-hover/list-item:ease-figma-in group-data-active/list-item:text-text-secondary in-data-keyboard:duration-0'
  const mainColour = toned || 'text-text-secondary group-aria-selected/list-item:text-text-primary'
  const sub = 'text-body-xs text-text-light truncate'
  // Each sub-text truncates on its own, so the tooltip checks them too.
  const subProps = { 'data-truncates': true, className: sub }
  const dot = <span className="text-body-s text-text-light">·</span>

  return (
    <span className={`flex min-w-0 flex-1 items-center gap-[6px] ${className}`}>
      {withIcon && icon && (
        <span
          data-list-item-icon
          style={iconSize === undefined ? undefined : { width: iconSize, height: iconSize }}
          className={`inline-flex shrink-0 items-center justify-center transition-colors duration-100 ease-figma-out ${iconColour} ${iconSize !== undefined ? '' : iconContainer ? ICON_CONTAINER[size] : imageIcon ? 'size-[16px]' : ICON_BOX[size]}`}
        >
          {icon}
        </span>
      )}
      {/* Not in Figma: hovering cut-off text shows the full text as a tooltip. */}
      <span
        className={`flex min-w-0 items-center gap-[4px] ${subTextAlignment === 'right' ? 'flex-1' : ''}`}
        onPointerEnter={showFullTextIfTruncated}
      >
        <span
          data-truncates
          className={`${MAIN_TEXT[mainTextStyle]} truncate ${mainColour} ${subTextAlignment === 'right' ? 'min-w-0 flex-1' : ''}`}
        >
          {mainText}
        </span>
        {subTextAlignment === 'none' && subText && <span {...subProps}>{subText}</span>}
        {subTextAlignment === 'left' &&
          [subText, subText2, subText3].map(
            (text, i) =>
              text && (
                <span key={i} className="contents">
                  {dot}
                  <span {...subProps}>{text}</span>
                </span>
              ),
          )}
        {subTextAlignment === 'right' && (subText || subText2) && (
          // Figma: main text and sub-text fill the row equally, sub-text on the right.
          <span className="flex min-w-0 flex-1 items-center justify-end gap-[4px]">
            {subText && <span {...subProps}>{subText}</span>}
            {subText2 && <span {...subProps}>{subText2}</span>}
          </span>
        )}
      </span>
    </span>
  )
}

export { ListItemContent }
export type { ListItemContentProps, MainTextStyle, SubTextAlignment }
