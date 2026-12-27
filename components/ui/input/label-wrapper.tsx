// All values from label-wrapper.figma.ts (Figma node 5117:122194).

import type { ReactNode } from 'react'

interface LabelWrapperProps {
  label: string
  /** Figma's Required: a red asterisk after the label. Screen readers get `required` from the field. */
  required?: boolean
  /** A line under the label. Figma has it on the Prod label. */
  subtext?: string
  /** Figma's Prod: a dark label, for questions in forms people fill in. */
  prod?: boolean
  /**
   * Figma's With Icon: a 10px icon after the label, before the asterisk, in
   * text/secondary. Figma's default is `chev-right-solid.svg` at 10px. Decorative.
   * Figma has it on the default label only, so it's ignored with `prod`.
   */
  icon?: ReactNode
  htmlFor?: string
  id?: string
  className?: string
}

/**
 * The field label used above every input (text input, selection, date, …).
 * The line is 12px text (13px with `prod`) trimmed to its 9px cap height and inset 3px; the
 * required asterisk sits 2px after it. The 9px height and the subtext's 8px
 * gap and padding are in rem, so from 1600px wide (globals.css, "Wide
 * screens") they grow with the text and the label keeps its spacing.
 *
 * Not in Figma: a label or subtext longer than its column wraps (long words
 * break) and the line grows, 14.4px between lines. The first line stays
 * where a single line is in Figma, with the icon and asterisk beside it.
 */
function LabelWrapper({
  label,
  required = false,
  subtext,
  prod = false,
  icon,
  htmlFor,
  id,
  className = '',
}: LabelWrapperProps) {
  const withIcon = Boolean(icon) && !prod
  const title = (
    <label
      id={id}
      htmlFor={htmlFor}
      // Figma: 9px tall, or 10px with the icon, the label centred in it.
      className={`flex ${withIcon ? 'min-h-[0.625rem]' : 'min-h-[0.5625rem]'} items-start gap-[2px] leading-none ${prod ? 'text-body-s font-semibold text-text-primary' : 'pl-[3px] text-body-xs font-medium-550 text-text-tertiary'}`}
    >
      {/* Trimmed to its capitals and centred on the first line's 9px (or 10px). */}
      <span
        className={`min-w-0 text-trim-cap-lines [overflow-wrap:anywhere] leading-14_4 ${withIcon ? 'pt-[calc((0.625rem-0.727em)/2)]' : 'pt-[calc((0.5625rem-0.727em)/2)]'}`}
      >
        {label}
      </span>
      {withIcon && (
        <span
          className="inline-flex size-[10px] shrink-0 items-center justify-center text-text-secondary"
          aria-hidden="true"
          data-label-icon
        >
          {icon}
        </span>
      )}
      {required && (
        <span
          // 9px tall: centred on the 10px line when there's an icon.
          className={`text-label leading-none font-medium-550 text-text-error ${withIcon ? 'mt-[0.03125rem]' : ''}`}
          aria-hidden="true"
        >
          *
        </span>
      )}
    </label>
  )
  if (!prod && !subtext) return <div className={className}>{title}</div>
  return (
    <div
      className={`flex flex-col gap-8 ${prod ? `pl-[3px] ${subtext ? 'pb-6' : 'pb-4'}` : ''} ${className}`}
    >
      {title}
      {subtext && (
        <span className="min-h-[0.5625rem] text-trim-cap-lines [overflow-wrap:anywhere] pt-[calc((0.5625rem-0.727em)/2)] text-body-xs leading-14_4 text-text-secondary">
          {subtext}
        </span>
      )}
    </div>
  )
}

export { LabelWrapper }
export type { LabelWrapperProps }
