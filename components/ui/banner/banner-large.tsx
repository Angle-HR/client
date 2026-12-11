'use client'

import { type ReactNode } from 'react'

import { Button } from '../button/button'
import { FlowButton } from '../button/flow-button'
import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'

import { BANNER_LARGE_ICONS, type BannerLargeFigmaState } from './banner.figma'

type BannerLargeState = BannerLargeFigmaState

interface BannerLargeAction {
  label: string
  onClick: () => void
}

interface BannerLargeProps {
  /** Figma's default is success. */
  state?: BannerLargeState
  title: ReactNode
  /** The second line, 240px wide; it runs on under the top button and close. */
  subText?: ReactNode
  showIcon?: boolean
  /** The tertiary button beside close (Figma's "Top CTA"). */
  topAction?: BannerLargeAction
  showCloseButton?: boolean
  onClose?: () => void
  /** The button group along the bottom: a secondary and a primary Flow Button. */
  secondaryAction?: BannerLargeAction
  primaryAction?: BannerLargeAction
  className?: string
}

// All values from banner.figma.ts (Figma node 7923:246932). Class strings are
// spelled out so Tailwind can see them.
const iconClasses: Record<BannerLargeState, string> = {
  success: 'text-text-success',
  info: 'text-text-banner-info',
  neutral: 'text-text-banner-neutral',
  loading: 'text-text-banner-neutral',
  warning: 'text-orange-4',
  error: 'text-text-banner-error',
}

/**
 * Figma's loading icon: the dual spinner in two colours, seven dots in the
 * state's colour and three in text/tertiary. A mask can only take one colour,
 * so it's drawn inline, from the 15px export.
 */
function Spinner() {
  return (
    // Not in Figma: it turns. Figma's spinner is still.
    <svg viewBox="0 0 15 15" className="size-[15px] shrink-0 animate-spin" aria-hidden="true">
      <g fill="currentColor">
        <path d="M8.26123 2.61073C8.35057 2.03673 8.89324 1.63513 9.44287 1.82321C9.99249 2.0113 10.1753 2.66117 9.89428 3.16957L9.2519 4.33154C9.1076 4.59255 8.77977 4.68209 8.49759 4.58553C8.21541 4.48896 8.01117 4.21735 8.05704 3.92265L8.26123 2.61073Z" />
        <path d="M10.9991 4.00115C11.4099 3.59038 12.085 3.58626 12.4178 4.06237C12.7506 4.53849 12.5149 5.1711 11.988 5.41579L10.7838 5.97504C10.5133 6.10067 10.1958 5.97956 10.0249 5.73512C9.85407 5.49068 9.84939 5.15088 10.0603 4.93998L10.9991 4.00115Z" />
        <path d="M12.3758 6.65552C12.9482 6.55637 13.5024 6.94189 13.5002 7.5228C13.498 8.10371 12.9409 8.48502 12.3692 8.38153L11.0628 8.145C10.7693 8.09187 10.5795 7.80996 10.5806 7.51172C10.5818 7.21348 10.7737 6.93302 11.0676 6.88212L12.3758 6.65552Z" />
        <path d="M8.26123 12.3893C8.35057 12.9633 8.89324 13.3649 9.44287 13.1768C9.99249 12.9888 10.1753 12.3389 9.89428 11.8305L9.2519 10.6685C9.1076 10.4075 8.77977 10.318 8.49759 10.4145C8.21541 10.5111 8.01117 10.7827 8.05704 11.0774L8.26123 12.3893Z" />
        <path d="M10.9991 10.9989C11.4099 11.4097 12.085 11.4138 12.4178 10.9377C12.7506 10.4616 12.5149 9.82895 11.988 9.58426L10.7838 9.02501C10.5133 8.89939 10.1958 9.02049 10.0249 9.26493C9.85407 9.50937 9.84939 9.84918 10.0603 10.0601L10.9991 10.9989Z" />
        <path d="M6.73925 12.3894C6.64991 12.9634 6.10723 13.365 5.55761 13.1769C5.00799 12.9888 4.82513 12.3389 5.10619 11.8305L5.74858 10.6686C5.89287 10.4075 6.22071 10.318 6.50289 10.4146C6.78506 10.5111 6.98931 10.7828 6.94344 11.0774L6.73925 12.3894Z" />
        <path d="M4.00136 10.999C3.59059 11.4097 2.91549 11.4138 2.58266 10.9377C2.24983 10.4616 2.48558 9.829 3.01245 9.58431L4.21664 9.02506C4.48713 8.89943 4.80466 9.02054 4.97553 9.26498C5.14641 9.50942 5.15109 9.84922 4.9402 10.0601L4.00136 10.999Z" />
      </g>
      <g className="fill-text-tertiary">
        <path d="M6.73897 2.61073C6.64963 2.03673 6.10696 1.63513 5.55733 1.82321C5.00771 2.0113 4.82486 2.66117 5.10592 3.16957L5.7483 4.33154C5.8926 4.59255 6.22043 4.68209 6.50261 4.58553C6.78479 4.48896 6.98903 4.21735 6.94316 3.92265L6.73897 2.61073Z" />
        <path d="M4.00109 4.00115C3.59032 3.59038 2.91522 3.58626 2.58239 4.06237C2.24956 4.53849 2.48531 5.1711 3.01217 5.41579L4.21636 5.97504C4.48686 6.10067 4.80438 5.97956 4.97526 5.73512C5.14613 5.49068 5.15081 5.15088 4.93992 4.93998L4.00109 4.00115Z" />
        <path d="M2.6244 6.65552C2.05201 6.55637 1.4978 6.94189 1.50001 7.5228C1.50221 8.10371 2.05933 8.48502 2.63095 8.38153L3.93743 8.145C4.2309 8.09187 4.42069 7.80996 4.41956 7.51172C4.41843 7.21348 4.22651 6.93302 3.93264 6.88212L2.6244 6.65552Z" />
      </g>
    </svg>
  )
}

/**
 * A notice with a title, an optional second line and up to three actions:
 * Figma's Banner/Large. It's laid out as Figma has it; place it yourself
 * (the jobs pages pin it to the bottom right).
 */
function BannerLarge({
  state = 'success',
  title,
  subText,
  showIcon = true,
  topAction,
  showCloseButton = true,
  onClose,
  secondaryAction,
  primaryAction,
  className = '',
}: BannerLargeProps) {
  const role = state === 'error' ? 'alert' : 'status'
  const icon = BANNER_LARGE_ICONS[state].icon

  return (
    <div
      role={role}
      aria-live={state === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      // The 0.5px stroke is an inset shadow (a 0.5px border would round to a
      // whole pixel). Figma counts it in the layout, so the padding is 8.5px.
      className={`flex w-[300px] max-w-full flex-col items-end rounded-lg-10 bg-bg-light p-[8.5px] shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-md)] ${className}`}
    >
      <div className="flex w-full items-start">
        <div className="flex min-w-0 flex-1 items-start gap-[7px] pt-[5px] pr-[5px] pb-[5px] pl-[3px]">
          {showIcon ? (
            <span className={`flex shrink-0 ${iconClasses[state]}`}>
              {state === 'loading' ? (
                <Spinner />
              ) : (
                <MaskIcon src={`/dashboard/icons/${icon}.svg`} size={15} />
              )}
            </span>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-[14px] py-[3px] pl-[3px]">
            <p className="text-trim-cap-lines [overflow-wrap:anywhere] text-body-s leading-19_5 font-semibold text-text-primary">
              {title}
            </p>
            {subText ? (
              // Figma: 240px wide, so under the top row's buttons it runs on past
              // its column; 6px under it.
              <p className="w-[240px] shrink-0 pb-[6px] text-trim-cap-lines [overflow-wrap:anywhere] text-body-s leading-19_5 text-text-secondary">
                {subText}
              </p>
            ) : null}
          </div>
        </div>
        {topAction ? (
          <Button variant="tertiary" size="sm" onClick={topAction.onClick}>
            {topAction.label}
          </Button>
        ) : null}
        {showCloseButton ? (
          // Figma: the light Icon Button with a faint fill on hover and press.
          <IconButton
            variant="light-w-hover"
            size="sm"
            aria-label="Dismiss"
            onClick={onClose}
            icon={<MaskIcon src="/dashboard/icons/x-mark-solid.svg" size={14} />}
          />
        ) : null}
      </div>
      {secondaryAction || primaryAction ? (
        // Figma uses the 25px Flow Buttons, drawn 24px tall. Not in Figma:
        // buttons too wide for one row wrap onto a second, still on the right,
        // rather than running out of the banner. (Likewise a word too long for
        // the title or sub-text breaks instead of running under the buttons.)
        <div className="flex max-w-full flex-wrap justify-end gap-[6px] pr-[8px] pb-[8px]">
          {secondaryAction ? (
            <FlowButton
              variant="secondary"
              size="xs"
              className="h-[24px]!"
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.label}
            </FlowButton>
          ) : null}
          {primaryAction ? (
            <FlowButton
              variant="primary"
              size="xs"
              className="h-[24px]!"
              onClick={primaryAction.onClick}
            >
              {primaryAction.label}
            </FlowButton>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export { BannerLarge }
export type { BannerLargeAction, BannerLargeProps, BannerLargeState }
