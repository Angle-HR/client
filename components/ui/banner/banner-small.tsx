'use client'

import { type ReactNode } from 'react'

import { Button } from '../button/button'
import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { showFullTextIfTruncated } from '../shared/overflow-title'

import { BANNER_SMALL_CLOSE, BANNER_SMALL_ICONS, BANNER_SMALL_UNDO } from './banner.figma'

type BannerSmallState = 'rest' | 'success' | 'error' | 'info'

interface BannerSmallProps {
  state?: BannerSmallState
  outline?: boolean
  showCloseButton?: boolean
  withButton?: boolean
  /** The button's words; Undo unless Figma names another ("Link job", 10670:731848). */
  buttonLabel?: string
  onUndo?: () => void
  onClose?: () => void
  children: ReactNode
  className?: string
}

// All values from banner.figma.ts (Figma node 2785:34165). Class strings are
// spelled out so Tailwind can see them.

// The icon has its own colour, not the message's.
const iconClasses: Record<BannerSmallState, string> = {
  rest: 'text-text-secondary',
  success: 'text-text-success',
  error: 'text-text-error',
  info: 'text-text-banner-info',
}

const bgClasses: Record<BannerSmallState, string> = {
  rest: 'bg-bg-banner-neutral',
  success: 'bg-bg-banner-success',
  error: 'bg-bg-banner-error',
  info: 'bg-bg-banner-info',
}

// Info's outline fill has its own dedicated (lighter) token; the other three
// states reuse their filled background at both outline settings.
const outlineBgClasses: Record<BannerSmallState, string> = {
  ...bgClasses,
  info: 'bg-bg-banner-info-outline',
}

const borderClasses: Record<BannerSmallState, string> = {
  rest: 'outline-border-banner-neutral',
  success: 'outline-border-banner-success',
  error: 'outline-border-banner-error',
  info: 'outline-border-banner-info',
}

// Info uses one text colour regardless of outline; success/error/neutral each
// have a distinct (if subtle) shade for their outlined vs filled-only look.
const textClasses: Record<BannerSmallState, string> = {
  rest: 'text-text-banner-neutral',
  success: 'text-text-banner-success',
  error: 'text-text-banner-error',
  info: 'text-text-banner-info',
}

const outlineTextClasses: Record<BannerSmallState, string> = {
  rest: 'text-text-banner-neutral-bd',
  success: 'text-text-banner-success-bd',
  error: 'text-text-banner-error-bd',
  info: 'text-text-banner-info',
}

function BannerSmall({
  state = 'rest',
  outline = true,
  showCloseButton = true,
  withButton = false,
  buttonLabel = 'Undo',
  onUndo,
  onClose,
  children,
  className = '',
}: BannerSmallProps) {
  const role = state === 'error' ? 'alert' : 'status'
  // Figma oddity, kept: without an outline, the Undo variants use the outline icons.
  const icon = BANNER_SMALL_ICONS[state][!outline && withButton ? 'outline' : 'solid']
  const ariaLive = state === 'error' ? ('assertive' as const) : ('polite' as const)

  const outerClasses = [
    'inline-flex items-center overflow-clip rounded-lg-10 pr-[3px]',
    withButton ? 'gap-[8px]' : '',
    outline ? outlineBgClasses[state] : bgClasses[state],
    // An inset outline, like a Figma stroke: it draws the edge without adding
    // 2px to the banner's 30px height.
    outline ? `outline -outline-offset-1 ${borderClasses[state]}` : '',
    className,
  ].join(' ')

  return (
    <div role={role} aria-live={ariaLive} aria-atomic="true" className={outerClasses}>
      <div
        className={`flex min-w-0 flex-1 items-center gap-[4px] p-[8px] ${outline ? outlineTextClasses[state] : textClasses[state]}`}
      >
        <MaskIcon src={`/dashboard/icons/${icon}.svg`} size={14} className={iconClasses[state]} />
        {/* Trimmed to cap height (9px) and centred on the 14px icon, as in Figma. */}
        <span
          className="min-w-0 flex-1 truncate-cap text-trim-cap text-body-s font-medium"
          onPointerEnter={showFullTextIfTruncated}
        >
          {children}
        </span>
      </div>
      {withButton && (
        <Button variant="secondary" size="sm" accent={BANNER_SMALL_UNDO[state]} onClick={onUndo}>
          {buttonLabel}
        </Button>
      )}
      {showCloseButton && (
        // The light Icon Button that fills on hover, its x-circle glyph 12.16px in
        // the 14px box.
        <IconButton
          variant={BANNER_SMALL_CLOSE.variant}
          size="sm"
          icon={
            <MaskIcon
              src={`/dashboard/icons/${BANNER_SMALL_CLOSE.icon}.svg`}
              size={BANNER_SMALL_CLOSE.maskSize}
            />
          }
          aria-label="Dismiss notification"
          onClick={onClose}
        />
      )}
    </div>
  )
}

export { BannerSmall }
export type { BannerSmallProps, BannerSmallState }
