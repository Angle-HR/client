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
  className?: string
}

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
  className = '',
}: TimeInputProps): ReactNode {
  const labelId = useId()
  const errorId = useId()
  const listId = useId()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const anchorRef = useRef<HTMLDivElement>(null)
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
  const chosen = formatTime({
    hour: clampPart(value.hour, 'hour'),
    minute: clampPart(value.minute, 'minute'),
    period: value.period,
  })
  const chosenIndex = options.findIndex((option) => formatTime(option) === chosen)

  // Pinned to the window at the field, placed before paint, as the Date input.
  // Figma's list is 1px narrower than the field, 2px below it or 3px above.
  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const anchor = anchorRef.current
      const list = listRef.current
      if (!anchor || !list) return
      const field = anchor.getBoundingClientRect()
      const viewport = {
        width: document.documentElement.clientWidth,
        height: document.documentElement.clientHeight,
      }
      const width = field.width - TIME_LIST.widthInset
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
          left: field.left,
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
  }, [open, listPosition])

  // Opening scrolls the chosen time (or 09:00 AM) to the top of the list, as
  // Figma draws it, and focuses the list for the arrow keys.
  useEffect(() => {
    if (!open || !placement) return
    const row = document.getElementById(`${listId}-${active}`)
    const scroller = document.getElementById(listId)
    if (row && scroller) {
      // The row sits where Figma's first row does, under the section's 4px.
      scroller.scrollTop +=
        row.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top -
        TIME_LIST.sectionPaddingTop
    }
    scroller?.focus({ preventScroll: true })
    // Only on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, placement !== null])

  function openList() {
    const fallback = options.findIndex((o) => formatTime(o) === formatTime(DEFAULT_SCROLL))
    setActive(chosenIndex >= 0 ? chosenIndex : Math.max(fallback, 0))
    setKeyed(false)
    setPlacement(null)
    setOpen(true)
  }

  function closeToButton() {
    setOpen(false)
    buttonSlotRef.current?.querySelector('button')?.focus()
  }

  function pick(index: number) {
    const option = options[index]
    if (option) onChange(option)
    closeToButton()
  }

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  // Handled keys are marked done, so the Floating Input's own keys stand aside.
  function onListKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const move = (to: number) => {
      event.preventDefault()
      const next = Math.min(Math.max(to, 0), options.length - 1)
      setActive(next)
      setKeyed(true)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' })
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
  // 16px below md, so iOS doesn't zoom; Figma's Body M from md up.
  const text = 'text-[1rem] md:text-body-m leading-none'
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
        onChange={(event) => onChange({ ...value, [key]: digits(event.target.value) })}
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
  const separator = (glyph: string) => (
    // 4px wide in Figma; centred in a fixed box, as the Date input's dot.
    <span
      aria-hidden="true"
      className={`flex w-[4px] shrink-0 justify-center overflow-visible text-text-light ${text}`}
    >
      {glyph}
    </span>
  )

  return (
    <div
      ref={wrapperRef}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null
        if (open && next && !wrapperRef.current?.contains(next)) setOpen(false)
      }}
      className={`flex flex-col gap-6 ${className}`}
    >
      <LabelWrapper label={label} required={required} id={labelId} />
      <div ref={anchorRef} className="relative">
        <div
          role="group"
          aria-labelledby={labelId}
          className={`flex h-[32px] w-full min-w-fit items-center gap-[4px] rounded-sm-8 border pr-0 pl-[7px] transition-colors duration-100 ease-figma-out ${SEGMENT_FIELD_STATES[state]}`}
        >
          {numberPart('hour', 'Hour')}
          {separator(':')}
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
          <span ref={buttonSlotRef} className="-mr-[1px] ml-auto inline-flex shrink-0 items-center">
            <IconButton
              variant="tertiary"
              size="md"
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
              width={placement?.width ?? TIME_LAYOUT.width - TIME_LIST.widthInset}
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
export type { Period, TimeInputProps, TimeParts }
