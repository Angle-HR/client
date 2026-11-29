'use client'

import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react'

import { MaskIcon } from '../icons/mask-icon'

import {
  FLOATING_CARET,
  FLOATING_SEARCH_ODDITIES,
  FLOATING_SEARCH_STATES,
  FLOATING_SEARCH_STATES_HOVER_BORDER,
  type FloatingSearchSize,
  type FloatingSearchState,
  type FloatingSearchStateSpec,
} from './floating-input.figma'

/** Set by `FloatingInput`, so a Medium search inside it is 36px tall, as in Figma. */
const FloatingPanelContext = createContext(false)

interface FloatingInputSearchProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'size' | 'children'
> {
  /** Figma's 🏗️ Size: Medium is 32px tall (36 inside a `FloatingInput`), Small 24. */
  size?: FloatingSearchSize
  /** Figma's "Hover Border": the bottom line shows only on hover, click and error. */
  hoverBorder?: boolean
  /** Figma's "Show Prefix Icon": the magnifying glass. On by default. */
  prefixIcon?: boolean
  /** Figma's "Show Caret": the blue caret. On by default. */
  caret?: boolean
  /** Figma's "With Button": a 24px tertiary `IconButton` at the end. */
  button?: ReactNode
  /** Figma's Filled-Chip: tags shown before the text. Use xSmall `Tag`s. */
  chips?: ReactNode
  /** Figma's Error: red text and a red bottom line. */
  invalid?: boolean
  /**
   * Pins one of Figma's states, for docs. The field then can't be focused or
   * typed in, and draws Figma's own caret and selection.
   */
  state?: FloatingSearchState
  /** Names the field for screen readers. The placeholder isn't a label. */
  'aria-label': string
  /** Classes for the row. The input takes everything else. */
  className?: string
}

/** Figma's colours for a state, with its two odd cells. */
function searchSpec(
  state: FloatingSearchState,
  size: FloatingSearchSize,
  hoverBorder: boolean,
  withButton: boolean,
): FloatingSearchStateSpec {
  const spec = (hoverBorder ? FLOATING_SEARCH_STATES_HOVER_BORDER : FLOATING_SEARCH_STATES)[state]
  if (state === 'clicked' && size === 'small') {
    if (hoverBorder) return { ...spec, icon: FLOATING_SEARCH_ODDITIES.smallClickedHoverBorderIcon }
    if (withButton) return { ...spec, text: FLOATING_SEARCH_ODDITIES.smallClickedButtonText }
  }
  return spec
}

// Written out in full so Tailwind sees each class. The bottom line is an
// inset shadow: Figma's stroke sits inside and takes no layout space, so the
// content centres on the full height.
const BORDER: Record<string, string> = {
  none: 'shadow-none',
  'border-transparent-light': 'shadow-[inset_0_-1px_0_var(--color-border-transparent-light)]',
  'border-transparent-medium': 'shadow-[inset_0_-1px_0_var(--color-border-transparent-medium)]',
  'border-input-error': 'shadow-[inset_0_-1px_0_var(--color-border-input-error)]',
}
const BORDER_HOVER: Record<string, string> = {
  'border-transparent-light': 'hover:shadow-[inset_0_-1px_0_var(--color-border-transparent-light)]',
}
const ICON: Record<string, string> = {
  'text-light': 'text-text-light',
  'text-secondary': 'text-text-secondary',
  'text-tertiary': 'text-text-tertiary',
  'text-primary': 'text-text-primary',
}
const ICON_HOVER: Record<string, string> = {
  'text-secondary': 'group-hover:text-text-secondary',
  'text-tertiary': 'group-hover:text-text-tertiary',
}
const PLACEHOLDER: Record<string, string> = {
  'text-tertiary': 'placeholder:text-text-tertiary',
  'text-primary': 'placeholder:text-text-primary',
  'text-error': 'placeholder:text-text-error',
}
const PLACEHOLDER_HOVER: Record<string, string> = {
  'text-tertiary': 'group-hover:placeholder:text-text-tertiary',
  'text-primary': 'group-hover:placeholder:text-text-primary',
}
// The typed text is the Filled colour, or red for Error.
const VALUE: Record<string, string> = {
  'text-error': 'text-text-error',
  default: 'text-text-primary',
}

/**
 * Figma's caret, drawn only when a state is pinned: a 1 × 16 line in
 * text/blue-light at the start of the text. Shown 400ms, hidden 400ms, and
 * back with a 30ms ease-out fade. It stays lit with reduced motion.
 */
function PinnedCaret() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const element = ref.current
    if (!element?.animate) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const { on, off, fadeIn } = FLOATING_CARET.blink
    const total = on + off
    const animation = element.animate(
      [
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: on / total },
        { opacity: 0, offset: on / total },
        { opacity: 0, offset: (total - fadeIn.ms) / total, easing: fadeIn.easing },
        { opacity: 1, offset: 1 },
      ],
      { duration: total, iterations: Infinity },
    )
    return () => animation.cancel()
  }, [])
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-part="caret"
      className="pointer-events-none absolute top-1/2 left-[2px] h-[16px] w-px -translate-y-1/2 rounded-full bg-[var(--color-blue-9)]"
    />
  )
}

/**
 * The search field at the top of a floating panel. Figma: Inputs/.Subcomponents/
 * Floating Input Search (7344:180917), values in floating-input.figma.ts.
 *
 * Live, the states follow the field: Rest, Hover on mouse over, Clicked while
 * it has focus, Filled once it has text, Filled-Chip with `chips`, Error with
 * `invalid`. Figma's Focus is text selected, and the code copies its
 * selection colour. The caret is the browser's, in Figma's blue.
 */
const FloatingInputSearch = forwardRef<HTMLInputElement, FloatingInputSearchProps>(
  function FloatingInputSearch(
    {
      size = 'medium',
      hoverBorder = false,
      prefixIcon = true,
      caret = true,
      button,
      chips,
      invalid = false,
      state: pinned,
      className = '',
      placeholder = 'Search…',
      value,
      defaultValue,
      onChange,
      onFocus,
      onBlur,
      ...inputProps
    },
    ref,
  ) {
    const inPanel = useContext(FloatingPanelContext)
    const [focused, setFocused] = useState(false)
    const [typed, setTyped] = useState(() => String(defaultValue ?? '') !== '')
    const filled = value !== undefined ? String(value) !== '' : typed

    const live: FloatingSearchState = invalid
      ? 'error'
      : focused
        ? 'clicked'
        : chips
          ? 'filledChip'
          : filled
            ? 'filled'
            : 'rest'
    const state = pinned ?? live
    const withButton = button !== undefined && button !== null
    const spec = searchSpec(state, size, hoverBorder, withButton)
    // Figma's prototype goes Rest → Hover on mouse over, and nowhere else.
    const hover =
      !pinned && state === 'rest' ? searchSpec('hover', size, hoverBorder, withButton) : null

    const height = size === 'small' ? 'h-[24px]' : inPanel ? 'h-[36px]' : 'h-[32px]'
    const row = [
      'group relative flex shrink-0 items-center gap-[2px]',
      height,
      size === 'small' ? 'px-[4px]' : 'px-[8px]',
      BORDER[spec.border ?? 'none'],
      hover?.border ? BORDER_HOVER[hover.border] : '',
      className,
    ]
      .filter(Boolean)
      .join(' ')

    const input = [
      'h-full min-w-0 flex-1 bg-transparent outline-none',
      size === 'small' ? 'text-body-s' : 'text-body-m',
      VALUE[spec.text === 'text-error' ? 'text-error' : 'default'],
      PLACEHOLDER[spec.text],
      hover ? PLACEHOLDER_HOVER[hover.text] : '',
      // Figma's Focus: the text selected on bg/Transparent/blue-accent medium.
      'selection:bg-bg-transparent-blue-accent-medium',
      // Figma's caret colour, text/blue-light (the primitive blue/9). Pinned
      // states draw Figma's own caret instead.
      pinned || !caret ? 'caret-transparent' : 'caret-[var(--color-blue-9)]',
      pinned ? 'pointer-events-none' : '',
    ]
      .filter(Boolean)
      .join(' ')

    return (
      <div className={row} data-state={state}>
        {prefixIcon ? (
          <span
            data-part="icon"
            className={`inline-flex shrink-0 ${ICON[spec.icon]} ${hover ? ICON_HOVER[hover.icon] : ''}`}
          >
            <MaskIcon src="/dashboard/icons/magnifying-glass-outline.svg" size={14} />
          </span>
        ) : null}
        {/* Figma's text frame: 2px each side. */}
        <div
          data-part="text"
          className="relative flex h-full min-w-0 flex-1 items-center gap-[2px] px-[2px]"
        >
          {pinned === 'focus' ? (
            <span
              aria-hidden="true"
              data-part="selection"
              className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 bg-bg-transparent-blue-accent-medium ${size === 'small' ? 'h-[15px]' : 'h-[16px]'}`}
            />
          ) : null}
          {chips ? (
            <span data-part="chips" className="flex shrink-0 items-center gap-[2px]">
              {chips}
            </span>
          ) : null}
          <input
            {...inputProps}
            ref={ref}
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={chips ? undefined : placeholder}
            value={value}
            defaultValue={defaultValue}
            readOnly={pinned !== undefined || inputProps.readOnly}
            tabIndex={pinned ? -1 : inputProps.tabIndex}
            aria-invalid={invalid || undefined}
            className={input}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              setTyped(event.target.value !== '')
              onChange?.(event)
            }}
            onFocus={(event: FocusEvent<HTMLInputElement>) => {
              setFocused(true)
              onFocus?.(event)
            }}
            onBlur={(event: FocusEvent<HTMLInputElement>) => {
              setFocused(false)
              onBlur?.(event)
            }}
          />
          {pinned && caret && spec.caret ? <PinnedCaret /> : null}
        </div>
        {button}
      </div>
    )
  },
)

export { FloatingInputSearch, FloatingPanelContext, searchSpec }
export type { FloatingInputSearchProps }
