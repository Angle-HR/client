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
 * The line is 12px text trimmed to its 9px cap height and inset 3px; the
 * required asterisk sits 2px after it. The 9px height and the subtext's 8px
 * gap and padding are in rem, so from 1600px wide (globals.css, "Wide
 * screens") they grow with the text and the label keeps its spacing.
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
      className={`flex ${withIcon ? 'h-[0.625rem]' : 'h-[0.5625rem]'} items-center gap-[2px] text-body-xs leading-none font-medium-550 ${prod ? 'text-text-primary' : 'pl-[3px] text-text-tertiary'}`}
    >
      {label}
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
          className="text-label leading-none font-medium-550 text-text-error"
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
        <span className="flex h-[0.5625rem] items-center text-body-xs leading-none text-text-secondary">
          {subtext}
        </span>
      )}
    </div>
  )
}

export { LabelWrapper }
export type { LabelWrapperProps }
