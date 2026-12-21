'use client'

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import {
  buttonClasses,
  type ButtonAccent,
  type ButtonSize,
  type ButtonVariant,
} from './button-classes'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual hierarchy. Use one `primary` per focal area. */
  variant?: ButtonVariant
  /** Colour accent. Use `red` only for destructive actions that can't be undone. */
  accent?: ButtonAccent
  /** Height: `sm` = 24px for tables and toolbars, `md` = 32px everywhere else. */
  size?: ButtonSize
  /** Icon before the label, shown at 14×14px. */
  iconPrefix?: ReactNode
  /** Icon after the label, shown at 14×14px. */
  iconSuffix?: ReactNode
  /** Shows a spinner before the label and ignores clicks, while staying focusable. Don't also set `disabled`. */
  loading?: boolean
  /** Overrides the accessible name. Only needed when the visible label isn't enough. */
  'aria-label'?: string
  /** Points to an element that explains the button, e.g. why it is disabled. */
  'aria-describedby'?: string
}

function Spinner() {
  return (
    <svg className="h-[14px] w-[14px] animate-spin" viewBox="0 0 16 16" fill="none">
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="28"
        strokeDashoffset="8"
      />
    </svg>
  )
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    accent = 'default',
    size = 'md',
    iconPrefix,
    iconSuffix,
    loading = false,
    disabled,
    onClick,
    children,
    className = '',
    type = 'button',
    ...props
  },
  ref,
) {
  const classes = buttonClasses({ variant, accent, size, className })

  const isLoading = loading && !disabled
  const spinnerOrPrefix = isLoading ? <Spinner /> : iconPrefix

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      // While loading the button stays focusable (so focus isn't lost mid-action) but ignores clicks.
      aria-disabled={isLoading || undefined}
      aria-busy={isLoading || undefined}
      onClick={(event) => {
        if (isLoading) {
          event.preventDefault()
          return
        }
        onClick?.(event)
      }}
      className={classes}
      {...props}
    >
      {spinnerOrPrefix && (
        <span className="inline-flex h-[14px] w-[14px] items-center justify-center shrink-0">
          {spinnerOrPrefix}
        </span>
      )}
      {/* Trimmed to its capitals, as Figma's label is, so its baseline lands
          exactly where a Text button's does: beside one ("Back" and "Use
          templates"), both fall on the same pixel row. Ends in "…" if the
          button has less room than its label (a narrow container or a max
          width): not in Figma. At its own width nothing changes. */}
      {children && <span className="text-trim-cap truncate-cap">{children}</span>}
      {iconSuffix && (
        <span className="inline-flex h-[14px] w-[14px] items-center justify-center shrink-0">
          {iconSuffix}
        </span>
      )}
    </button>
  )
})

export { Button }
export type { ButtonProps, ButtonVariant, ButtonAccent, ButtonSize }
