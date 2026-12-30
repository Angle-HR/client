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
  type RefObject,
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

/**
 * Set by `FloatingInput`. Inside the panel a Medium search is 36px tall and
 * always Clicked, as in Figma, and takes focus when the panel opens unless
 * `autoFocus` is off.
 */
const FloatingPanelContext = createContext<{ autoFocus: boolean; listId?: string } | null>(null)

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
  /**
   * The prefix icon's file, when Figma swaps the glass for another glyph (the
   * Email/Fallback modal's user-circle, 10333:310506).
   */
  prefixIconName?: string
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

// The caret: a 16px line in text/blue-light (the primitive blue/9), 1.5px
// wide (Figma's is 1px; made thicker on request, 29 Nov 2026). The browser's
// caret can't be made wider, so the code draws its own.
const CARET_CLASSES =
  'pointer-events-none absolute top-1/2 h-[16px] w-[1.5px] -translate-y-1/2 rounded-full bg-[var(--color-blue-9)]'

/**
 * Figma's blink: shown 400ms, hidden at once, hidden 400ms, back with a 30ms
 * ease-out fade. Starting it again keeps the caret lit for 400ms, so it stays
 * solid while you type or move it. Nothing blinks with reduced motion.
 */
function startBlink(element: HTMLElement): Animation | null {
  if (!element.animate) return null
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null
  const { on, off, fadeIn } = FLOATING_CARET.blink
  const total = on + off
  return element.animate(
    [
      { opacity: 1, offset: 0 },
      { opacity: 1, offset: on / total },
      { opacity: 0, offset: on / total },
      { opacity: 0, offset: (total - fadeIn.ms) / total, easing: fadeIn.easing },
      { opacity: 1, offset: 1 },
    ],
    { duration: total, iterations: Infinity },
  )
}

/** Figma's caret, drawn when a state is pinned: at the start of the text, blinking. */
function PinnedCaret() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const animation = ref.current ? startBlink(ref.current) : null
    return () => animation?.cancel()
  }, [])
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-part="caret"
      className={`left-[2px] ${CARET_CLASSES}`}
    />
  )
}

/**
 * The live caret: placed after the text before the cursor, measured with a
 * hidden copy of it in the same font. Shown while the field has focus and
 * nothing is selected; a selection shows Figma's Focus colour instead.
 */
function useDrawnCaret(
  enabled: boolean,
  input: RefObject<HTMLInputElement | null>,
  value: unknown,
) {
  const caret = useRef<HTMLSpanElement>(null)
  const mirror = useRef<HTMLSpanElement>(null)
  const placeNow = useRef<(() => void) | null>(null)
  useEffect(() => {
    const field = input.current
    const line = caret.current
    const copy = mirror.current
    if (!enabled || !field || !line || !copy) return
    let blink: Animation | null = null
    let frame = 0

    function place() {
      frame = 0
      if (!field || !line || !copy) return
      const start = field.selectionStart
      if (document.activeElement !== field || start === null || start !== field.selectionEnd) {
        blink?.cancel()
        blink = null
        line.style.opacity = '0'
        return
      }
      copy.textContent = field.value.slice(0, start)
      // Its laid-out width, not its size on screen: a dialog opening round the
      // field is scaled down, which would put the caret before the last letter.
      const before = Number.parseFloat(getComputedStyle(copy).width) || 0
      const x = field.offsetLeft + before - field.scrollLeft
      const right = field.offsetLeft + field.clientWidth
      line.style.transform = `translateX(${Math.min(x, right)}px)`
      line.style.opacity = '1'
      blink?.cancel()
      blink = startBlink(line)
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(place)
    }

    const events = ['focus', 'blur', 'input', 'select', 'scroll', 'keyup', 'pointerup'] as const
    for (const name of events) field.addEventListener(name, schedule)
    document.addEventListener('selectionchange', schedule)
    place()
    placeNow.current = schedule
    return () => {
      placeNow.current = null
      for (const name of events) field.removeEventListener(name, schedule)
      document.removeEventListener('selectionchange', schedule)
      if (frame) cancelAnimationFrame(frame)
      blink?.cancel()
    }
  }, [enabled, input])

  // The browser says nothing when the code changes the text (a search cleared
  // after a pick), so the caret follows the value too.
  useEffect(() => placeNow.current?.(), [value])
  return { caretRef: caret, mirrorRef: mirror }
}

/**
 * The search field at the top of a floating panel. Figma: Inputs/.Subcomponents/
 * Floating Input Search (7344:180917), values in floating-input.figma.ts.
 *
 * Live, the states follow the field: Rest, Hover on mouse over, Clicked while
 * it has focus, Filled once it has text, Filled-Chip with `chips`, Error with
 * `invalid`. Inside a `FloatingInput` it's always Clicked (or Error), as in
 * Figma, and takes focus when the panel opens. Figma's Focus is text
 * selected, and the code copies its selection colour. The caret is drawn by
 * the code, in Figma's blue.
 */
const FloatingInputSearch = forwardRef<HTMLInputElement, FloatingInputSearchProps>(
  function FloatingInputSearch(
    {
      size = 'medium',
      hoverBorder = false,
      prefixIcon = true,
      prefixIconName = 'magnifying-glass-outline',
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
    const panel = useContext(FloatingPanelContext)
    const inPanel = panel !== null
    const listId = pinned ? undefined : panel?.listId
    const inputRef = useRef<HTMLInputElement | null>(null)
    const [focused, setFocused] = useState(false)
    const [typed, setTyped] = useState(() => String(defaultValue ?? '') !== '')
    const filled = value !== undefined ? String(value) !== '' : typed

    // In the panel the search is always active: Figma's panels hold it at Clicked.
    const live: FloatingSearchState = invalid
      ? 'error'
      : focused || inPanel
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

    const drawCaret = !pinned && caret
    const { caretRef, mirrorRef } = useDrawnCaret(drawCaret, inputRef, value)

    // The panel opening is the search being clicked: focus it. A popover is
    // often hidden while it's measured, so try again on the next frame.
    const autoFocus = !pinned && panel?.autoFocus === true
    useEffect(() => {
      if (!autoFocus) return
      const field = inputRef.current
      field?.focus({ preventScroll: true })
      if (!field || document.activeElement === field) return
      const frame = requestAnimationFrame(() => field.focus({ preventScroll: true }))
      return () => cancelAnimationFrame(frame)
    }, [autoFocus])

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
      // 16px on a touch screen below md, so iOS doesn't zoom the page into a
      // menu's search (as the Text and Time inputs do).
      'max-md:pointer-coarse:text-[1rem]',
      VALUE[spec.text === 'text-error' ? 'text-error' : 'default'],
      PLACEHOLDER[spec.text],
      hover ? PLACEHOLDER_HOVER[hover.text] : '',
      // Figma's Focus: the text selected on bg/Transparent/blue-accent medium.
      'selection:bg-bg-transparent-blue-accent-medium',
      // The code draws the caret, so the browser's is hidden.
      'caret-transparent',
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
            <MaskIcon src={`/dashboard/icons/${prefixIconName}.svg`} size={14} />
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
            ref={(element) => {
              inputRef.current = element
              if (typeof ref === 'function') ref(element)
              else if (ref) ref.current = element
            }}
            data-floating-search=""
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={chips ? undefined : placeholder}
            value={value}
            defaultValue={defaultValue}
            readOnly={pinned !== undefined || inputProps.readOnly}
            tabIndex={pinned ? -1 : inputProps.tabIndex}
            aria-invalid={invalid || undefined}
            // In a panel with a list it's a combobox: the arrow keys move
            // through the list while focus stays here (see FloatingInput).
            {...(listId
              ? {
                  role: 'combobox',
                  'aria-controls': listId,
                  'aria-expanded': true,
                  'aria-autocomplete': 'list' as const,
                }
              : {})}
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
          {drawCaret ? (
            <>
              <span
                ref={caretRef}
                aria-hidden="true"
                data-part="caret"
                className={`left-0 opacity-0 ${CARET_CLASSES}`}
              />
              {/* The text before the cursor, in the field's font, to place the caret. */}
              <span
                ref={mirrorRef}
                aria-hidden="true"
                className={`pointer-events-none invisible absolute top-0 left-0 whitespace-pre max-md:pointer-coarse:text-[1rem] ${size === 'small' ? 'text-body-s' : 'text-body-m'}`}
              />
            </>
          ) : null}
        </div>
        {button}
      </div>
    )
  },
)

export { FloatingInputSearch, FloatingPanelContext, searchSpec }
export type { FloatingInputSearchProps }
