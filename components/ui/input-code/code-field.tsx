'use client'

import {
  forwardRef,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react'

import { Button } from '../button/button'
import { MaskIcon } from '../icons/mask-icon'
import { HIDE_NATIVE, Scrollbar } from '../list/scrollbar'

import { CODE_FIELD_LAYOUT } from './input-code.figma'

import type { CodeFieldState } from './input-code.figma'

interface CodeFieldProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  'children' | 'value' | 'defaultValue'
> {
  value?: string
  defaultValue?: string
  /** Placeholder and Filled follow the value. Set Error or Disabled here, or pin any state to show it. */
  state?: CodeFieldState
  /** Error look (also set by `aria-invalid`). */
  invalid?: boolean
  /** The code's language. JSON is highlighted; anything else is shown plain. */
  language?: string
  /** The tool bar button's text. Defaults to the language in capitals ("JSON"). */
  languageLabel?: string
  /** Called when the language button is pressed. Figma has no menu for it. */
  onLanguageClick?: () => void
  /** Figma's "Show tool bar". On by default. */
  showToolbar?: boolean
  /** Replaces the language button. */
  toolbar?: ReactNode
  /** Figma's secondary action: a button under the code, on the right. Off when not given. */
  secondaryAction?: ReactNode
}

// All values from input-code.figma.ts (Figma node 997:24057). Class strings
// are spelled out so Tailwind can see them.

type Look = 'placeholder' | 'hover' | 'focus' | 'filled' | 'error' | 'disabled'

const FOCUS =
  'focus-within:bg-bg-input-focus! focus-within:border-border-input-focus! focus-within:ease-figma-out!'

const FIELD_STATES: Record<Look, string> = {
  // Only the empty field hovers (Figma: Place holder ↔ Hover).
  placeholder: `bg-bg-input-placeholder border-border-input-placeholder hover:bg-bg-input-hover hover:border-border-input-hover hover:ease-figma-in ${FOCUS}`,
  filled: `bg-bg-input-filled border-border-input-filled ${FOCUS}`,
  hover: 'bg-bg-input-hover border-border-input-hover',
  focus: 'bg-bg-input-focus border-border-input-focus',
  error: 'bg-bg-input-error border-border-input-error',
  // The text token is 20% black / white; nothing is faded.
  disabled: 'pointer-events-none bg-bg-input-disabled border-border-input-disabled',
}

const PLACEHOLDER: Record<Look, string> = {
  placeholder: 'placeholder:text-text-input-placeholder',
  filled: 'placeholder:text-text-input-placeholder',
  hover: 'placeholder:text-text-input-hover',
  focus: 'placeholder:text-text-input-placeholder',
  error: 'placeholder:text-text-input-placeholder',
  disabled: 'placeholder:text-text-input-disabled',
}

// Fira Code 13/23 (Mono/Body/S). Figma's text box is 4px above the first
// line's cap height and 12px below the last line's baseline: 25px for one
// line. A 23px line puts the cap 7px below its top and the baseline 7px above
// its bottom, so -3px above (on the text box) and 5px below make the same
// 25px. Below md the text is 16px, so iOS Safari doesn't zoom in (not in Figma).
const TEXT =
  'pb-[5px] font-mono text-[13px] leading-[23px] max-md:pointer-coarse:text-[1rem] whitespace-pre-wrap [overflow-wrap:anywhere]'

/** Splits JSON into string values (green) and the rest (black). */
function highlightJson(code: string): ReactNode[] {
  const out: ReactNode[] = []
  const strings = /"(?:[^"\\\n]|\\.)*"?/g
  let last = 0
  let match: RegExpExecArray | null
  while ((match = strings.exec(code))) {
    const start = match.index
    const end = start + match[0].length
    if (start > last) out.push(code.slice(last, start))
    // A string followed by a colon is a key, which stays black.
    const isKey = /^\s*:/.test(code.slice(end))
    out.push(
      isKey ? (
        match[0]
      ) : (
        <span key={start} className="text-text-input-json-txt-green">
          {match[0]}
        </span>
      ),
    )
    last = end
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

/** A box for code. Figma: .Subcomponents/Input/Code. */
const CodeField = forwardRef<HTMLTextAreaElement, CodeFieldProps>(function CodeField(
  {
    value,
    defaultValue,
    onChange,
    state,
    invalid,
    language = 'json',
    languageLabel,
    onLanguageClick,
    showToolbar = true,
    toolbar,
    secondaryAction,
    placeholder = 'Enter some code',
    disabled,
    className = '',
    ...props
  },
  ref,
) {
  const [own, setOwn] = useState(defaultValue ?? '')
  const code = value ?? own
  const fieldRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)
  const drag = useRef({ startY: 0, startHeight: 0, height: 0 })

  function onHandleDown(event: PointerEvent<HTMLSpanElement>) {
    const field = fieldRef.current
    if (!field) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    drag.current = {
      startY: event.clientY,
      startHeight: field.getBoundingClientRect().height,
      height: 0,
    }
  }

  // While dragging, the height is written straight to the field, so a pointer
  // move doesn't re-render it; the drag's end puts it in state.
  function onHandleMove(event: PointerEvent<HTMLSpanElement>) {
    const field = fieldRef.current
    if (!field || !event.currentTarget.hasPointerCapture?.(event.pointerId)) return
    const next = Math.max(
      CODE_FIELD_LAYOUT.restHeight,
      Math.round(drag.current.startHeight + event.clientY - drag.current.startY),
    )
    drag.current.height = next
    field.style.height = `${next}px`
  }

  function onHandleUp() {
    if (drag.current.height) setHeight(drag.current.height)
    drag.current.height = 0
  }

  // Double-clicking the handle goes back to the field's own height. It also
  // clears a height written during a drag that never reached state.
  function resetHeight() {
    const field = fieldRef.current
    if (field) {
      field.style.height = ''
    }
    drag.current.height = 0
    setHeight(null)
  }

  // A dragged height fixes the field; the code scrolls inside it.
  // Double-clicking the handle goes back to growing with the code.
  const sized: CSSProperties | undefined = height ? { height } : undefined

  const isError =
    state === 'error' ||
    invalid ||
    props['aria-invalid'] === true ||
    props['aria-invalid'] === 'true'
  const isDisabled = disabled || state === 'disabled'

  const look: Look = isDisabled
    ? 'disabled'
    : isError
      ? 'error'
      : state === 'hover'
        ? 'hover'
        : state === 'focus' || state === 'selected'
          ? 'focus'
          : code
            ? 'filled'
            : 'placeholder'

  const colour = isDisabled ? 'text-text-input-disabled' : 'text-text-input-json-txt-black'

  return (
    <div
      ref={fieldRef}
      style={sized}
      data-language={language}
      className={`relative flex w-full flex-col items-end gap-[12px] rounded-sm-8 border p-[11px] transition-colors duration-100 ease-figma-out ${FIELD_STATES[look]} ${className}`}
    >
      {showToolbar &&
        (toolbar ?? (
          <Button
            variant="tertiary"
            size="sm"
            disabled={isDisabled}
            onClick={onLanguageClick}
            iconSuffix={<MaskIcon src="/dashboard/icons/chevron-down-solid.svg" size={14} />}
          >
            {languageLabel ?? language.toUpperCase()}
          </Button>
        ))}

      <div
        ref={scrollRef}
        className={`-mt-[3px] flex min-h-0 w-full flex-1 flex-col overflow-y-auto ${HIDE_NATIVE}`}
      >
        <div
          data-slot="text-box"
          // Selected: Figma's text box, from 4px above the cap, takes the
          // highlight; the box here starts 3px higher.
          className={`relative isolate grid w-full flex-1 ${state === 'selected' ? "before:absolute before:inset-x-0 before:top-[3px] before:bottom-0 before:-z-10 before:bg-bg-input-highlighted before:content-['']" : ''}`}
        >
          {/* The highlighted copy sets the height; the textarea sits on top
            with clear text, so typing, selection and the caret are native. */}
          <pre
            aria-hidden="true"
            className={`pointer-events-none m-0 [grid-area:1/1] ${TEXT} ${colour}`}
          >
            {language === 'json' && !isDisabled ? highlightJson(code) : code}
            {/* Keeps the height of an empty field or a trailing empty line. */}
            {code === '' || code.endsWith('\n') ? ' ' : null}
          </pre>
          <textarea
            ref={ref}
            value={code}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
              if (value === undefined) setOwn(e.target.value)
              onChange?.(e)
            }}
            disabled={isDisabled}
            placeholder={placeholder}
            // One row; the highlighted copy sets the real height.
            rows={1}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            aria-invalid={isError || undefined}
            className={`m-0 h-full w-full resize-none overflow-hidden bg-transparent text-transparent caret-text-input-json-txt-black outline-none [grid-area:1/1] selection:bg-bg-input-highlighted ${TEXT} ${PLACEHOLDER[look]}`}
            {...props}
          />
        </div>
      </div>

      {secondaryAction}

      <Scrollbar target={scrollRef} />
      {isDisabled ? null : (
        // Not in Figma: drag the corner to make the field taller or shorter,
        // as on the text area.
        <span
          aria-hidden="true"
          data-resize-handle=""
          title="Drag to resize"
          onPointerDown={onHandleDown}
          onPointerMove={onHandleMove}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
          onDoubleClick={resetHeight}
          // An invisible 24px hit area round the 14px corner (WCAG's minimum target).
          className="absolute right-0 bottom-0 z-20 flex size-[14px] cursor-ns-resize touch-none items-end justify-end p-[3px] text-text-light after:absolute after:-inset-[5px] hover:text-text-secondary"
        >
          <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
            <path
              d="M7 1 1 7M7 4.5 4.5 7"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </span>
      )}
    </div>
  )
})

export { CodeField }
export type { CodeFieldProps, CodeFieldState }
