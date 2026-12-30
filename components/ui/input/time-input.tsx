'use client'

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'

import { IconButton } from '../button/icon-button'
import { FloatingInput, FloatingInputSection } from '../floating-input/floating-input'
import { FLOATING_PANEL } from '../floating-input/floating-input.figma'
import { MaskIcon } from '../icons/mask-icon'
import { ListItemSelected } from '../list/list-item-selected'
import { useDismiss } from '../shared/use-dismiss'
import { useTypeAhead } from '../shared/use-type-ahead'

import {
  SEGMENT_FIELD_STATES,
  placeCalendar,
  type CalendarPlacement,
  type CalendarPosition,
} from './date-input'
import { HelperText } from './helper-text'
import { LabelWrapper } from './label-wrapper'
import { TIME_LAYOUT, TIME_LIST } from './time-input.figma'

type Period = 'AM' | 'PM'

interface TimeParts {
  /** 1–12, as typed ("9" or "09"). */
  hour: string
  /** 0–59, as typed. */
  minute: string
  period: Period | ''
}

interface TimeInputProps {
  label: string
  value: TimeParts
  onChange: (value: TimeParts) => void
  /** Minutes between the times in the list. Figma shows half hours (30). */
  step?: number
  /** Shown under the field, and turns its border red. */
  errorText?: string
  disabled?: boolean
  /** Adds Figma's red asterisk to the label and marks each part required. */
  required?: boolean
  /**
   * Where the list opens: below the field (Figma's Down), above it (Up), or
   * `auto` (the default), as the Date input's calendar.
   */
  listPosition?: CalendarPosition
  /** Figma's Text input height: 32px (`md`, the Time Picker) or 25px (`sm`). */
  size?: TimeInputSize
  /**
   * The clock button, on by default. Without it (Figma's availability rows)
   * the whole field is one button that opens the list: the time is picked
   * from the list, not typed.
   */
  withButton?: boolean
  /** Figma's Show Label off: the label isn't shown, but still names the field. */
  hideLabel?: boolean
  className?: string
}

type TimeInputSize = 'sm' | 'md'

// Figma's Text input at 25px and 32px (values in time-input.figma.ts). The
// border sits inside Figma's 8px left padding, so the CSS padding is 7px.
const SIZE_CONFIG: Record<
  TimeInputSize,
  {
    field: string
    text: string
    /** The buttonless field has no inputs for iOS to zoom into, so it keeps Figma's size. */
    shownText: string
    separator: string
    colon: string
    button: 'sm' | 'md'
    buttonSlot: string
  }
> = {
  sm: {
    field: 'h-[25px] pl-[7px] pr-0 rounded-sm-7',
    text: 'text-body-s',
    shownText: 'text-body-s',
    separator: 'w-[3px]',
    // Figma's 25px time shows ⋅ between the hour and minute too.
    colon: '⋅',
    button: 'sm',
    buttonSlot: '',
  },
  md: {
    field: 'h-[32px] pl-[7px] pr-0 rounded-sm-8',
    text: 'text-body-m',
    shownText: 'text-body-m',
    separator: 'w-[4px]',
    colon: ':',
    button: 'md',
    buttonSlot: '-mr-[1px]',
  },
}

// The buttonless field is a button, so keyboard focus shows on the button
// itself: the Text input's Focus look, as a focused part gets.
const BUTTON_FOCUS =
  'focus-visible:bg-bg-input-focus! focus-visible:border-border-input-focus! focus-visible:ease-figma-out!'

const EMPTY_TIME: TimeParts = { hour: '', minute: '', period: '' }

const pad = (part: string) => (part ? part.padStart(2, '0') : '')

/** "09:30 AM", or '' until hour, minute and AM/PM are all set. */
function formatTime({ hour, minute, period }: TimeParts): string {
  return hour && minute && period ? `${pad(hour)}:${pad(minute)} ${period}` : ''
}

/** Every time of day, `step` minutes apart, starting at 12:00 AM. */
function timeOptions(step = 30): TimeParts[] {
  const every = Math.min(Math.max(Math.round(step), 1), 720)
  const options: TimeParts[] = []
  for (let minutes = 0; minutes < 24 * 60; minutes += every) {
    const hour24 = Math.floor(minutes / 60)
    options.push({
      hour: String(hour24 % 12 || 12).padStart(2, '0'),
      minute: String(minutes % 60).padStart(2, '0'),
      period: hour24 < 12 ? 'AM' : 'PM',
    })
  }
  return options
}

/** Keeps a typed part in range: hours 1–12, minutes 0–59. */
function clampPart(part: string, kind: 'hour' | 'minute'): string {
  if (!part) return ''
  const n = Number(part)
  if (kind === 'hour') return pad(String(Math.min(Math.max(n, 1), 12)))
  return pad(String(Math.min(n, 59)))
}

const digits = (text: string) => text.replace(/\D/g, '').slice(0, 2)

/** The panel's padding above and below the list that scrolls inside it. */
const PANEL_PADDING_Y = FLOATING_PANEL.padding.top + FLOATING_PANEL.padding.bottom

/**
 * What each part can hold. Each part is as wide as the widest of these, so
 * typing never moves the parts after it ("44" is the widest pair in Inter,
 * "AM" wider than "PM"). Not in Figma, where the parts hug their text.
 */
const DIGIT_PAIRS = ['00', '11', '22', '33', '44', '55', '66', '77', '88', '99'] as const
const PERIODS = ['AM', 'PM'] as const

/** Not in Figma: with no time set, the list opens here. */
const DEFAULT_SCROLL: TimeParts = { hour: '09', minute: '00', period: 'AM' }

/**
 * A time of day typed as 00 : 00 ⋅ AM, with a list of times to pick from.
 * Figma: Inputs/Time Picker ⏰ (11920:435682).
 */
function TimeInput({
  label,
  value,
  onChange,
  step = 30,
  errorText,
  disabled = false,
  required = false,
  listPosition = 'auto',
  size = 'md',
  withButton = true,
  hideLabel = false,
  className = '',
}: TimeInputProps): ReactNode {
  const labelId = useId()
  const valueId = useId()
  const errorId = useId()
  const listId = useId()
  const config = SIZE_CONFIG[size]
  const fieldButtonRef = useRef<HTMLButtonElement>(null)
  const fieldGroupRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const buttonSlotRef = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  // The highlight only shows once the arrow keys move it; Figma's open list
  // marks the chosen time with its check alone.
  const [keyed, setKeyed] = useState(false)
  const [placement, setPlacement] = useState<
    (CalendarPlacement & { width: number; style: CSSProperties }) | null
  >(null)

  const options = timeOptions(step)
  const withCheck = (placement?.width ?? TIME_LAYOUT.width) >= TIME_LIST.checkFitsFrom
  const chosen = formatTime({
    hour: clampPart(value.hour, 'hour'),
    minute: clampPart(value.minute, 'minute'),
    period: value.period,
  })
  const chosenIndex = options.findIndex((option) => formatTime(option) === chosen)

  // Pinned to the window at the field, placed before paint, as the Date input:
  // 2px below it or 3px above, as Figma. It fills the field's width (Figma's
  // is 1px narrower), measured on the field itself, which can grow past its
  // container on phones. Never narrower than a time and its check, so a 25px
  // field's list doesn't cut "06:00 PM" short (the user's call, 29 Dec).
  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const fieldBox = withButton ? fieldGroupRef.current : fieldButtonRef.current
      const list = listRef.current
      if (!fieldBox || !list) return
      const field = fieldBox.getBoundingClientRect()
      const viewport = {
        width: document.documentElement.clientWidth,
        height: document.documentElement.clientHeight,
      }
      const width = Math.max(field.width, TIME_LIST.checkFitsFrom)
      const { vertical, align } = placeCalendar(
        field,
        { width, height: TIME_LIST.height.down },
        viewport,
        listPosition,
      )
      setPlacement({
        vertical,
        align,
        width,
        style: {
          width,
          ...(vertical === 'down'
            ? { top: field.bottom + TIME_LIST.offset.down }
            : { bottom: viewport.height - field.top + TIME_LIST.offset.up }),
          ...(align === 'left' ? { left: field.left } : { right: viewport.width - field.right }),
        },
      })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, { capture: true, passive: true })
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, { capture: true })
    }
  }, [open, listPosition, withButton])

  // Opening scrolls the chosen time (or 09:00 AM) to the top of the list, as
  // Figma draws it, and focuses the list for the arrow keys.
  useEffect(() => {
    if (!open || !placement) return
    const row = document.getElementById(`${listId}-${active}`)
    const first = document.getElementById(`${listId}-0`)
    const scroller = document.getElementById(listId)
    if (row && first && scroller) {
      // The row sits where Figma's first row does, under the section's 4px.
      // Read from the layout, not the screen: the list is still scaling in,
      // which would scroll it short of the chosen time.
      scroller.scrollTop = row.offsetTop - first.offsetTop
    }
    scroller?.focus({ preventScroll: true })
    // Only on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, placement !== null])

  const typeAhead = useTypeAhead()

  function openList() {
    const fallback = options.findIndex((o) => formatTime(o) === formatTime(DEFAULT_SCROLL))
    setActive(chosenIndex >= 0 ? chosenIndex : Math.max(fallback, 0))
    setKeyed(false)
    setPlacement(null)
    setOpen(true)
  }

  function trigger() {
    return withButton ? buttonSlotRef.current?.querySelector('button') : fieldButtonRef.current
  }

  function closeToButton() {
    setOpen(false)
    trigger()?.focus()
  }

  function pick(index: number) {
    const option = options[index]
    if (option) onChange(option)
    closeToButton()
  }

  // The list handles its own Escape; this one is for focus outside it.
  useDismiss(open, {
    inside: [wrapperRef],
    onDismiss: () => setOpen(false),
    returnFocus: trigger,
  })

  // Handled keys are marked done, so the Floating Input's own keys stand aside.
  function onListKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const move = (to: number) => {
      event.preventDefault()
      const next = Math.min(Math.max(to, 0), options.length - 1)
      setActive(next)
      setKeyed(true)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' })
    }
    const rows = options.map((_, index) => document.getElementById(`${listId}-${index}`)!)
    const typed = typeAhead(event, rows, rows[active] ?? null)
    if (typed) {
      if (typed.row) move(rows.indexOf(typed.row))
      return
    }
    // The first arrow press lights up the chosen time rather than skipping it.
    if (event.key === 'ArrowDown') move(keyed ? active + 1 : active)
    else if (event.key === 'ArrowUp') move(keyed ? active - 1 : active)
    else if (event.key === 'Home') move(0)
    else if (event.key === 'End') move(options.length - 1)
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      pick(active)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      closeToButton()
    }
  }

  const isEmpty = !value.hour && !value.minute && !value.period
  const state = disabled
    ? 'disabled'
    : errorText
      ? 'error'
      : open
        ? 'open'
        : isEmpty
          ? 'empty'
          : 'filled'
  const textColour = disabled
    ? 'text-text-input-disabled placeholder:text-text-input-disabled'
    : `${errorText ? 'text-text-input-error' : 'text-text-input-filled'} placeholder:text-text-input-placeholder`
  // 16px on a touch screen below md, so iOS doesn't zoom; otherwise Figma's Body M (32px) or S (25px).
  const text = `${config.text} max-md:pointer-coarse:text-[1rem] leading-none`
  const shownText = `${config.shownText} leading-none`
  const shared = {
    'aria-invalid': errorText ? true : undefined,
    'aria-describedby': errorText ? errorId : undefined,
    disabled,
    required: required || undefined,
    className: `absolute inset-0 w-full bg-transparent outline-none ${text} ${textColour}`,
  }

  // Hidden copies of everything a part can hold share one grid cell, so the
  // cell takes the widest and the part keeps its width as you type. The
  // input fills the cell, its text on the left.
  const sizer = (widest: readonly string[]) =>
    widest.map((shown) => (
      <span
        key={shown}
        aria-hidden="true"
        data-time-sizer=""
        className={`invisible [grid-area:1/1] whitespace-pre ${text}`}
      >
        {shown}
      </span>
    ))
  const numberPart = (key: 'hour' | 'minute', name: string) => (
    <span className="relative inline-grid shrink-0">
      {sizer(DIGIT_PAIRS)}
      <input
        {...shared}
        value={value[key]}
        // Two digits are kept in range as they're typed (99 becomes 12 or 59),
        // not only on leaving the part (the user's call, 20 Dec).
        onChange={(event) => {
          const part = digits(event.target.value)
          onChange({ ...value, [key]: part.length === 2 ? clampPart(part, key) : part })
        }}
        onBlur={() => {
          const fixed = clampPart(value[key], key)
          if (fixed !== value[key]) onChange({ ...value, [key]: fixed })
        }}
        inputMode="numeric"
        placeholder="00"
        aria-label={name}
      />
    </span>
  )
  const separator = (glyph: string, textClass = text) => (
    // 4px wide in Figma (3px at 25px); centred in a fixed box, as the Date input's dot.
    <span
      aria-hidden="true"
      className={`flex ${config.separator} shrink-0 justify-center overflow-visible text-text-light ${textClass}`}
    >
      {glyph}
    </span>
  )
  // The buttonless field shows each part as text. Nothing is typed there, so
  // the parts hug their text, as Figma draws them.
  const shownPart = (shown: string, set: boolean) => (
    <span
      aria-hidden="true"
      data-time-part=""
      className={`shrink-0 whitespace-pre ${shownText} ${
        disabled
          ? 'text-text-input-disabled'
          : !set
            ? 'text-text-input-placeholder'
            : errorText
              ? 'text-text-input-error'
              : 'text-text-input-filled'
      }`}
    >
      {shown}
    </span>
  )
  const fieldClass = `flex ${config.field} w-full min-w-fit items-center gap-[4px] border transition-colors duration-100 ease-figma-out ${SEGMENT_FIELD_STATES[state]}`

  return (
    <div
      ref={wrapperRef}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null
        if (open && next && !wrapperRef.current?.contains(next)) setOpen(false)
      }}
      className={`flex flex-col gap-6 ${className}`}
    >
      {hideLabel ? (
        <span id={labelId} className="sr-only">
          {label}
        </span>
      ) : (
        <LabelWrapper label={label} required={required} id={labelId} />
      )}
      <div className="relative">
        {!withButton ? (
          <button
            ref={fieldButtonRef}
            type="button"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-labelledby={`${labelId} ${valueId}`}
            aria-describedby={errorText ? errorId : undefined}
            disabled={disabled}
            onClick={() => (open ? setOpen(false) : openList())}
            onKeyDown={(event) => {
              // ↓ and ↑ open the list too, as a select does.
              if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
                event.preventDefault()
                openList()
              }
            }}
            // A double click opens and closes it; it shouldn't select the AM or PM.
            // As much room after AM as before the hour (paddingRight in the spec).
            className={`${fieldClass} pr-[7px]! text-left outline-none select-none ${BUTTON_FOCUS}`}
          >
            <span id={valueId} className="sr-only">
              {chosen || 'No time set'}
            </span>
            {shownPart(value.hour ? pad(value.hour) : '00', Boolean(value.hour))}
            {separator(config.colon, shownText)}
            {shownPart(value.minute ? pad(value.minute) : '00', Boolean(value.minute))}
            {separator('⋅', shownText)}
            {shownPart(value.period || 'AM', Boolean(value.period))}
          </button>
        ) : (
          <div ref={fieldGroupRef} role="group" aria-labelledby={labelId} className={fieldClass}>
            {numberPart('hour', 'Hour')}
            {separator(config.colon)}
            {numberPart('minute', 'Minute')}
            {separator('⋅')}
            <span className="relative inline-grid shrink-0">
              {sizer(PERIODS)}
              <input
                {...shared}
                value={value.period}
                onChange={(event) => {
                  const typed = event.target.value.toUpperCase()
                  const period: Period | '' = typed.includes('P')
                    ? 'PM'
                    : typed.includes('A')
                      ? 'AM'
                      : ''
                  onChange({ ...value, period })
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                    event.preventDefault()
                    onChange({ ...value, period: value.period === 'AM' ? 'PM' : 'AM' })
                  }
                }}
                placeholder="AM"
                aria-label="AM or PM"
                autoComplete="off"
              />
            </span>
            <span
              ref={buttonSlotRef}
              className={`${config.buttonSlot} ml-auto inline-flex shrink-0 items-center`}
            >
              <IconButton
                variant="tertiary"
                size={config.button}
                aria-label="Choose a time"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                // Figma keeps the button at Rest in a disabled field, as the Date input.
                aria-disabled={disabled || undefined}
                tabIndex={disabled ? -1 : undefined}
                onClick={() => (open ? setOpen(false) : openList())}
                icon={
                  <MaskIcon
                    src={`/dashboard/icons/${TIME_LAYOUT.clockIcon}.svg`}
                    size={14}
                    className="text-text-input-icon-suffix"
                  />
                }
              />
            </span>
          </div>
        )}
        {open ? (
          <div
            ref={listRef}
            data-placement={placement ? `${placement.vertical} ${placement.align}` : undefined}
            style={placement?.style}
            className={`fixed z-50 ${placement ? '' : 'invisible top-0 left-0'}`}
          >
            {/* Figma: the Floating Input with its scrollbar, no fade (More ??
                off), no header and no search. Its height includes the panel's
                padding, so the list inside scrolls at that height less 6px. */}
            <FloatingInput
              width={placement?.width ?? TIME_LAYOUT.width}
              maxHeight={
                (placement?.vertical === 'up' ? TIME_LIST.height.up : TIME_LIST.height.down) -
                PANEL_PADDING_Y
              }
              fade={TIME_LIST.fade}
              // Not in Figma: moving the mouse hands the highlight back to
              // it, as in the Floating Input's other lists.
              onPointerMove={() => {
                if (keyed) setKeyed(false)
              }}
              listProps={{
                id: listId,
                'aria-label': label,
                tabIndex: -1,
                'aria-activedescendant': `${listId}-${active}`,
                onKeyDown: onListKeyDown,
              }}
            >
              <FloatingInputSection>
                {options.map((option, index) => (
                  <ListItemSelected
                    key={formatTime(option)}
                    id={`${listId}-${index}`}
                    size={TIME_LIST.row.size}
                    mainText={formatTime(option)}
                    withIcon={false}
                    selected={index === chosenIndex}
                    state={keyed && index === active ? 'hover' : 'rest'}
                    onClick={() => pick(index)}
                    // Too narrow for the check (under the 88px field): it's
                    // hidden, and the chosen time stays selected for screen readers.
                    className={withCheck ? '' : '[&>[data-list-item-trailing]]:hidden'}
                  />
                ))}
              </FloatingInputSection>
            </FloatingInput>
          </div>
        ) : null}
      </div>
      {errorText ? (
        <div role="alert">
          <HelperText id={errorId} state="error">
            {errorText}
          </HelperText>
        </div>
      ) : null}
    </div>
  )
}

export { EMPTY_TIME, formatTime, TimeInput, timeOptions }
export type { Period, TimeInputProps, TimeInputSize, TimeParts }
