import { DualSpinner } from '../icons/dual-spinner'
import { MaskIcon } from '../icons/mask-icon'

import type { StatusKind, StatusSize } from './status.figma'
import type { HTMLAttributes, ReactNode } from 'react'

// Class strings are written out so Tailwind sees them; the spec test checks
// them against status.figma.ts.

const ICON_COLOUR: Record<StatusKind, string> = {
  success: 'text-bg-status-icon-success',
  warning: 'text-bg-status-icon-warning',
  error: 'text-bg-status-icon-error',
  info: 'text-bg-status-icon-info',
  neutral: 'text-text-secondary',
}

const TITLE_COLOUR: Record<StatusKind, string> = {
  success: 'text-text-status-success',
  warning: 'text-text-status-warning',
  error: 'text-text-status-error',
  info: 'text-text-status-info',
  neutral: 'text-text-secondary',
}

const ROW: Record<StatusSize, string> = {
  medium: 'min-h-[14px] gap-[4px]',
  small: 'min-h-[11px] px-[2px]',
}

/** Medium with the subtext: 3px, except Neutral, which keeps 4 (as in Figma). */
const ROW_WITH_SUBTEXT: Record<StatusKind, string> = {
  success: 'min-h-[14px] gap-[3px]',
  warning: 'min-h-[14px] gap-[3px]',
  error: 'min-h-[14px] gap-[3px]',
  info: 'min-h-[14px] gap-[3px]',
  neutral: 'min-h-[14px] gap-[4px]',
}

/** Inter/Body/xS/Medium 12px and Inter/Caption/M/Medium 11px, trimmed to cap height. */
const TITLE: Record<StatusSize, string> = {
  medium: 'text-body-xs font-medium',
  small: 'text-caption-m font-medium',
}

const ICON_SIZE: Record<StatusSize, number> = { medium: 14, small: 11 }
/** The spinner's box, the icon's size. */
const SPINNER_SIZE: Record<StatusSize, string> = { medium: 'size-[14px]', small: 'size-[11px]' }

/**
 * Not in Figma, where the title is always one line: a long title wraps under
 * itself. The row is top-aligned and the title sits half the row's spare
 * height down, so one line is centred on the icon exactly as Figma draws it
 * and further lines (16px / 14.4px apart) run on below.
 */
const TITLE_WRAP: Record<StatusSize, string> = {
  medium: 'pt-[calc((14px-0.727em)/2)] leading-16',
  small: 'pt-[calc((11px-0.727em)/2)] leading-14_4',
}

/**
 * Figma's bullet: a 3.75px dot centred in the 18px indent, its bottom 1.33px
 * above the baseline. The hanging indent lines wrapped text up with the first.
 */
const BULLET =
  "pl-[18px] -indent-[18px] before:mr-[7.12px] before:ml-[7.13px] before:inline-block before:size-[3.75px] before:rounded-full before:bg-current before:align-[1.33px] before:content-['']"

interface StatusProps extends HTMLAttributes<HTMLElement> {
  /** Figma's "Status". */
  status?: StatusKind
  /** Figma's "Size". Small has no subtext. */
  size?: StatusSize
  /** Figma's "✏️ Title". */
  children: ReactNode
  /**
   * Figma's "📝 SubText", shown as a bulleted list under the title, one item
   * each. Medium only, as in Figma.
   */
  subtext?: ReactNode[]
  /**
   * Swaps the icon, as Figma's instances do (the email templates' Sending and
   * Delivered). A Solid icon's file name in /public/dashboard/icons.
   */
  icon?: string
  /**
   * Shows the turning spinner in place of the icon, for work that is still
   * running, like "Checking this job…". Figma swaps in its still
   * icon/spinner-dual (the email templates' Sending).
   */
  loading?: boolean
}

/**
 * An icon and a short coloured label for a state: "✓ Compliant",
 * "⚠ Invalid email address". With `subtext`, the details follow as bullets.
 * Figma: 🟤 Status (9253:302366), values in status.figma.ts.
 */
function Status({
  status = 'success',
  size = 'medium',
  children,
  subtext,
  icon,
  loading = false,
  className = '',
  ...props
}: StatusProps) {
  const glyph = icon ?? (status === 'success' ? 'check-badge-solid' : 'exclamation-triangle-solid')
  const withSubtext = size === 'medium' && subtext !== undefined && subtext.length > 0
  const content = (
    <>
      {loading ? (
        <DualSpinner className={`${SPINNER_SIZE[size]} ${ICON_COLOUR[status]}`} />
      ) : (
        <MaskIcon
          src={`/dashboard/icons/${glyph}.svg`}
          size={ICON_SIZE[size]}
          className={ICON_COLOUR[status]}
        />
      )}
      <span
        className={`min-w-0 text-trim-cap-lines [overflow-wrap:anywhere] ${TITLE_WRAP[size]} ${TITLE[size]} ${TITLE_COLOUR[status]}`}
      >
        {children}
      </span>
    </>
  )
  if (!withSubtext) {
    return (
      <span
        {...props}
        data-status={status}
        className={`inline-flex w-fit max-w-full shrink-0 items-start ${ROW[size]} ${className}`}
      >
        {content}
      </span>
    )
  }
  return (
    <div {...props} data-status={status} className={`flex flex-col gap-[12px] ${className}`}>
      <span data-part="row" className={`flex items-start ${ROW_WITH_SUBTEXT[status]}`}>
        {content}
      </span>
      <ul
        role="list"
        className="text-body-xs leading-19_2 font-normal text-trim-cap-lines text-text-secondary"
      >
        {subtext.map((item, index) => (
          <li key={index} className={BULLET}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

export { Status }
export type { StatusProps }
