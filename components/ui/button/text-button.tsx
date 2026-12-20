'use client'

import { forwardRef, type ReactNode, type ElementType, type ComponentPropsWithRef } from 'react'

type TextButtonSize = 'xs' | 'sm' | 'md' | 'lg'
type TextButtonUnderline = 'hover' | 'always' | 'never'
type TextButtonAccent = 'default' | 'blue'

type TextButtonOwnProps = {
  /** Text size: `xs` = 10px, `sm` = 12px, `md` = 13px, `lg` = 14px. Match the surrounding copy. */
  size?: TextButtonSize
  /** Medium weight instead of regular. For standalone links, not mid-sentence. */
  bold?: boolean
  /**
   * Figma's Colour: `default` (Neutral, dark grey) or `blue`. Blue only exists with
   * `underline="hover"` and without `wrapped`; with other options it's ignored.
   */
  accent?: TextButtonAccent
  /**
   * When the underline shows. `hover` (default) underlines on hover and press;
   * `always` keeps it at rest too; `never` drops it and starts in the softer
   * secondary grey instead. `true` and `false` still work and mean `always` and `hover`.
   */
  underline?: TextButtonUnderline | boolean
  /** Adds 6px padding and a faint fill on hover, so the button reads as a target on its own. Pair with `underline="never"`. */
  wrapped?: boolean
  /** Icon before the label: 10px (`xs`, `sm`), 11px (`md`) or 12px (`lg`). */
  iconLeft?: ReactNode
  /**
   * Overrides the left icon's box, in px. Figma instances can switch the nested
   * icon's size: the jobs bar's Filter and Grid view use 11px icons at `sm`.
   */
  iconLeftSize?: number
  /** Icon after the label: 10px (`xs`, `sm`, `md`) or 12px (`lg`). Use the external-link icon for links that leave the app. */
  iconRight?: ReactNode
  /**
   * Overrides the right icon's box, in px. A swapped icon keeps its own size:
   * the candidate panel's Download and "Add more info" use 11px icons at `md`.
   */
  iconRightSize?: number
  /** Avatar between the left icon and the label, 12px. Ignored at `xs` and `sm`. */
  avatar?: ReactNode
  /** Renders an `<a>` instead of a `<button>`. */
  href?: string
  /** Overrides the root element, e.g. Next.js `Link` for client-side navigation. */
  as?: ElementType
  /** Layout only (width, margin). Don't override the colours here. */
  className?: string
}

type TextButtonProps = TextButtonOwnProps &
  Omit<ComponentPropsWithRef<'button'>, keyof TextButtonOwnProps> &
  Omit<ComponentPropsWithRef<'a'>, keyof TextButtonOwnProps>

const sizeClasses: Record<TextButtonSize, string> = {
  xs: 'text-caption-s leading-16 gap-[2px]',
  sm: 'text-body-xs leading-[19.2px] gap-[2px]',
  md: 'text-body-s gap-[2px]',
  lg: 'text-body-l gap-[2px]',
}

// Icon sizes scale with text size (from Figma). Left and right differ at md.
const leftIconSize: Record<TextButtonSize, string> = {
  xs: 'h-[10px] w-[10px]',
  sm: 'h-[10px] w-[10px]',
  md: 'h-[11px] w-[11px]',
  lg: 'h-[12px] w-[12px]',
}

const rightIconSize: Record<TextButtonSize, string> = {
  xs: 'h-[10px] w-[10px]',
  sm: 'h-[10px] w-[10px]',
  md: 'h-[10px] w-[10px]',
  lg: 'h-[12px] w-[12px]',
}

const TextButton = forwardRef<HTMLElement, TextButtonProps>(function TextButton(
  {
    size = 'md',
    bold = false,
    accent = 'default',
    underline = 'hover',
    wrapped = false,
    iconLeft,
    iconLeftSize,
    iconRightSize,
    iconRight,
    avatar,
    href,
    as,
    children,
    className = '',
    ...props
  },
  ref,
) {
  const Component = as || (href ? 'a' : 'button')
  const underlineMode: TextButtonUnderline =
    underline === true ? 'always' : underline === false ? 'hover' : underline
  // Figma has Blue only with the hover underline, unwrapped.
  const blue = accent === 'blue' && underlineMode === 'hover' && !wrapped

  const classes = [
    // Not in Figma: never wider than its container; a longer label ends in "…".
    'group/text-button inline-flex max-w-full items-center whitespace-nowrap',
    // Figma: hover and press fade in over 100ms (ease in), out over 100ms (ease out).
    'transition-[color,text-decoration-color,background-color] duration-100 ease-figma-out hover:ease-figma-in active:ease-figma-in',
    // Figma: grey at rest, darker grey on hover, blue accent on press and focus.
    // Blue: blue (btn-blue tertiary) at rest and on hover, then the same as Neutral.
    underlineMode === 'never'
      ? 'text-text-secondary'
      : blue
        ? 'text-text-btn-blue-tertiary'
        : 'text-text-primary',
    blue ? 'hover:text-text-btn-blue-tertiary' : 'hover:text-text-primary',
    'active:text-text-blue-accent focus-visible:text-text-blue-accent',
    // Figma's focus is the blue text alone: no ring or outline.
    'focus-visible:outline-none',
    // Figma: 6px padding; a faint 4px-round fill on hover only.
    wrapped && 'p-[6px] rounded-xs-4 hover:bg-bg-transparent-light active:bg-transparent',
    // Figma's jobs Sort flow (8440:567170) keeps a menu's trigger in its Hover
    // look while the menu is open.
    wrapped && 'aria-expanded:bg-bg-transparent-light aria-expanded:text-text-primary',
    'disabled:text-text-light disabled:cursor-not-allowed disabled:bg-transparent',
    sizeClasses[size],
    bold ? 'font-medium' : 'font-regular',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const componentProps: Record<string, unknown> = {
    ref,
    className: classes,
    ...props,
  }

  if (href) componentProps.href = href
  if (Component === 'button' && !props.type) componentProps.type = 'button'

  const showAvatar = avatar && size !== 'sm' && size !== 'xs'

  return (
    <Component {...componentProps}>
      {iconLeft && (
        <span
          style={iconLeftSize ? { width: iconLeftSize, height: iconLeftSize } : undefined}
          // Both icons take the label's colour in every state (Figma differs at md and
          // lg on press and focus; see text-button.figma.ts).
          className={`inline-flex items-center justify-center shrink-0 ${leftIconSize[size]}`}
        >
          {iconLeft}
        </span>
      )}
      {showAvatar && (
        // Figma: a 12px avatar plus 1px right padding, after the left icon.
        <span className="inline-flex h-[12px] w-[13px] pr-[1px] items-center justify-center shrink-0">
          {avatar}
        </span>
      )}
      {children && (
        // Figma trims the text to its cap height and never wraps it, so the button is as tall as
        // its icons (10px at xs/sm, 12px at md/lg; 22–24px wrapped).
        // text-trim-cap does the same, so icons centre exactly on the capitals.
        // The underline goes on the label only, so it never runs under the avatar or icons.
        // Figma: offset 10% of the font size; no underline on focus or when disabled.
        // truncate-cap keeps it on one line and ends it in "…" if the button is
        // squeezed (not in Figma).
        <span
          className={[
            'text-trim-cap truncate-cap underline-offset-[10%]',
            underlineMode === 'hover' &&
              'group-[:hover:not(:disabled)]/text-button:underline group-[:active:not(:disabled)]/text-button:underline',
            underlineMode === 'always' && 'underline',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {children}
        </span>
      )}
      {iconRight && (
        <span
          className={`inline-flex ${rightIconSize[size]} items-center justify-center shrink-0`}
          style={iconRightSize ? { width: iconRightSize, height: iconRightSize } : undefined}
        >
          {iconRight}
        </span>
      )}
    </Component>
  )
})

export { TextButton }
export type { TextButtonAccent, TextButtonProps, TextButtonSize, TextButtonUnderline }
