'use client'

import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'

import { FloatingInput, FloatingInputSearch, FloatingInputSection } from '../floating-input'
import { HelperText, type HelperTextState } from '../input/helper-text'
import { LabelWrapper } from '../input/label-wrapper'
import { ListItemDefault } from '../list/list-item-default'
import { ListItemMultiSelect } from '../list/list-item-multi-select'
import { ListItemSelected } from '../list/list-item-selected'
import { Divider } from '../notification/divider'
import { useDismiss } from '../shared/use-dismiss'
import { useTypeAhead } from '../shared/use-type-ahead'
import { Slots } from '../slots/slots'
import { Chip } from '../tags/chip'
import { Tag } from '../tags/tag'

import { SelectionField } from './selection-field'
import { SELECTION_TAGS } from './selection-field.figma'

// The Floating Input list's height under its 36px search: with the panel's
// 1px top and 5px bottom inset, the whole panel is 249px, as the Slots list.
const FLOATING_LIST_MAX_HEIGHT = 207

interface SelectOption {
  value: string
  label: string
  /** Optional leading visual (e.g. a CountryFlag) shown in the trigger and rows. */
  icon?: ReactNode
  /** The visual on this option's chip, when it differs from `icon` (a smaller avatar, say). */
  chipIcon?: ReactNode
  /** Extra words a searchable field matches this option by, e.g. an abbreviation. */
  keywords?: string
  /** A header drawn above the first option of this group, e.g. "Not a match". */
  group?: string
}

/** The height of the list's bottom fade (Slots). */
const SCROLLING_FADE = 28

interface InputSelectionProps {
  label?: string
  showLabel?: boolean
  helperText?: string
  helperState?: HelperTextState
  showHelper?: boolean
  errorText?: string
  size?: 'sm' | 'md' | 'lg'
  value?: string | string[]
  defaultValue?: string | string[]
  placeholder?: string
  options: SelectOption[]
  multiple?: boolean
  withSelection?: boolean
  onChange?: (value: string | string[]) => void
  showPrefixIcon?: boolean
  prefixIcon?: ReactNode
  disabled?: boolean
  required?: boolean
  name?: string
  id?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  className?: string
  /** The field becomes a text box that filters the options as you type. */
  searchable?: boolean
  /** With `searchable`: typed text that matches no option can be added as one. */
  allowCustom?: boolean
  /**
   * How chosen values show in a multi-select: plain tags, or chips that carry
   * the option's icon (a person's avatar, say). With chips the prefix icon
   * gives way once something is chosen.
   */
  selectionStyle?: 'tag' | 'chip'
  /**
   * Puts a search box at the top of the list instead of in the field, with
   * this placeholder. For lists whose field shows chips. The list is then
   * Figma's Floating Input (7964:213037): its search, its sections, and a
   * titled section for the footer.
   */
  listSearchPlaceholder?: string
  /** With a list search: how tall the options get before they scroll, in px. Figma's 249px panel by default. */
  listMaxHeight?: number
  /** Names that search for screen readers. Defaults to "Search" and the label. */
  listSearchLabel?: string
  /**
   * An action pinned under the options, e.g. "Create new team". With a list
   * search, `section` is the title over it (Figma's Floating Sub-Header).
   */
  footerAction?: { label: string; icon?: ReactNode; onClick: () => void; section?: string }
  /** Inside a group input: Figma's ⛔ Position, which sets the field's corners. */
  groupPosition?: 'left' | 'center' | 'right'
  /** The chosen option's icon in the field. `false` keeps icons to the list (Figma 6106:104715). */
  showValueIcon?: boolean
  /** Red border without an error message here (a group shows its own). */
  invalid?: boolean
  /** Describes the field when the helper text lives outside it. */
  'aria-describedby'?: string
}

function InputSelection({
  label,
  showLabel = true,
  helperText,
  helperState = 'neutral',
  showHelper = true,
  errorText,
  size = 'md',
  value: controlledValue,
  defaultValue,
  placeholder = 'Select an option',
  options,
  multiple = false,
  withSelection = multiple,
  onChange,
  showPrefixIcon = false,
  prefixIcon,
  disabled,
  required,
  name,
  id: externalId,
  className = '',
  searchable = false,
  allowCustom = false,
  selectionStyle = 'tag',
  listSearchPlaceholder,
  listSearchLabel,
  listMaxHeight = FLOATING_LIST_MAX_HEIGHT,
  footerAction,
  groupPosition,
  invalid = false,
  showValueIcon = true,
  ...props
}: InputSelectionProps) {
  const generatedId = useId()
  const fieldId = externalId || generatedId
  const listboxId = `${fieldId}-listbox`
  const helperId = `${fieldId}-helper`
  const labelId = `${fieldId}-label`

  const wrapperRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [dropUp, setDropUp] = useState(false)
  // Mounted stays true slightly past `open=false` so the exit transition can
  // play — a plain `{open && ...}` unmounts before a CSS transition starts.
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)
  // Not in Figma: the list opens and closes without motion when the keyboard
  // did it. Keyboard users repeat it often, and a fade only slows them down.
  const [instant, setInstant] = useState(false)
  const pointerDown = useRef(false)
  function openList(next: boolean | ((was: boolean) => boolean), viaKeyboard: boolean) {
    setInstant(viaKeyboard)
    setOpen(next)
  }
  const [internalValue, setInternalValue] = useState<string | string[]>(
    defaultValue ?? (multiple ? [] : ''),
  )
  const value = controlledValue ?? internalValue

  const hasError = !!errorText || invalid
  const displayHelperState: HelperTextState = hasError ? 'error' : helperState
  const displayHelperText = hasError ? errorText : helperText

  const selectedArray = Array.isArray(value) ? value : value ? [value] : []
  const labelFor = (v: string) => options.find((o) => o.value === v)?.label ?? v
  // A multi-select without tags shows its choices elsewhere, so the field
  // itself never displays one.
  const showsValue = !withSelection && !multiple

  const term = searchable || listSearchPlaceholder ? query.trim().toLowerCase() : ''
  const shownOptions = term
    ? options.filter((o) => `${o.label} ${o.keywords ?? ''}`.toLowerCase().includes(term))
    : options
  // Typed text that is neither an option nor already chosen can be added.
  const customValue =
    allowCustom &&
    term &&
    !options.some((o) => o.label.toLowerCase() === term) &&
    !selectedArray.some((v) => v.toLowerCase() === term)
      ? query.trim()
      : ''

  // Flip the listbox above the trigger when there isn't enough room below,
  // but only if there's actually more room above — otherwise keep the default
  // (a short list near the bottom of a tall page shouldn't flip needlessly).
  useLayoutEffect(() => {
    if (!open || !wrapperRef.current) return
    const rect = wrapperRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const spaceAbove = rect.top
    const listboxSpace = 253 // max-h-[249px] + the 4px gap to the trigger
    setDropUp(spaceBelow < listboxSpace && spaceAbove > spaceBelow)
  }, [open])

  // Adjust state during render rather than in an effect — mounting on open
  // and clearing `visible` on close both need to happen before paint, not
  // after an effect runs.
  if (open && !mounted) setMounted(true)
  if (!open && visible) setVisible(false)
  if (open && instant && !visible) setVisible(true)
  if (!open && instant && mounted) setMounted(false)
  // What was typed only lasts while the list is open.
  if (!open && query) setQuery('')

  useEffect(() => {
    if (instant) return
    if (open) {
      // One frame so the enter transition starts from the closed state
      // rather than snapping straight to open (no-op on first paint).
      const raf = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(raf)
    }
    // Unmount once the 100ms exit has played.
    const timeout = setTimeout(() => setMounted(false), 100)
    return () => clearTimeout(timeout)
  }, [open, instant])

  // Escape closes it at once; a press outside lets it fade.
  useDismiss(open, {
    inside: [wrapperRef],
    onDismiss: (reason) => (reason === 'escape' ? openList(false, true) : setOpen(false)),
  })

  function commit(next: string | string[]) {
    if (controlledValue === undefined) setInternalValue(next)
    onChange?.(next)
  }

  function selectOption(optValue: string, viaKeyboard = false) {
    if (multiple) {
      const arr = selectedArray.includes(optValue)
        ? selectedArray.filter((v) => v !== optValue)
        : [...selectedArray, optValue]
      commit(arr)
    } else {
      commit(optValue)
      openList(false, viaKeyboard)
    }
    setQuery('')
  }

  function onSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      // Enter takes the best match; text that matches nothing is added as typed.
      const pick = (term ? shownOptions[0]?.value : undefined) ?? customValue
      if (pick) selectOption(pick, true)
    } else if (event.key === 'Backspace' && !query && withSelection && selectedArray.length) {
      commit(selectedArray.slice(0, -1))
    } else if (event.key === 'ArrowDown' && !open) {
      openList(true, true)
    }
  }

  // In the Floating Input's search, a row the arrow keys have highlighted is
  // picked by the panel (it clicks it), so Enter is left to it.
  function onListSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    const panel = event.currentTarget.closest('[data-floating-panel]')
    if (event.key === 'Enter' && panel?.querySelector('[role="option"][data-active]')) return
    onSearchKeyDown(event)
  }

  // Not in Figma: keys in an open list without a search. Focus stays on the
  // field; ↑, ↓, Home, End and typing a row's first letters move a highlight
  // (`data-active`, as in the Floating Input), and Enter or Space picks it.
  const plainList = !searchable && !listSearchPlaceholder
  const listRef = useRef<HTMLUListElement>(null)
  const activeRow = useRef<HTMLElement | null>(null)
  const [keyed, setKeyed] = useState(false)
  const spacePicked = useRef(false)
  const typeAhead = useTypeAhead()
  if (!open && keyed) setKeyed(false)

  function highlight(row: HTMLElement | null) {
    const field = document.getElementById(fieldId)
    activeRow.current?.removeAttribute('data-active')
    activeRow.current = row
    setKeyed(row !== null)
    if (!row) {
      listRef.current?.removeAttribute('data-keyboard')
      field?.removeAttribute('aria-activedescendant')
      return
    }
    listRef.current?.setAttribute('data-keyboard', '')
    if (!row.id) row.id = `${listboxId}-${rowsOf().indexOf(row)}`
    row.setAttribute('data-active', '')
    field?.setAttribute('aria-activedescendant', row.id)
    // Scroll the list, not the page, to show the row clear of the bottom fade.
    const scroller = listRef.current?.parentElement
    if (!scroller) return
    const box = scroller.getBoundingClientRect()
    const rect = row.getBoundingClientRect()
    const bottom = box.bottom - SCROLLING_FADE
    if (rect.top < box.top) scroller.scrollTop -= box.top - rect.top
    else if (rect.bottom > bottom) scroller.scrollTop += rect.bottom - bottom
  }

  // Closed, however it closed: the highlight went with the list.
  useEffect(() => {
    if (open) return
    activeRow.current = null
    document.getElementById(fieldId)?.removeAttribute('aria-activedescendant')
  }, [open, fieldId])

  function rowsOf(): HTMLElement[] {
    return Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [],
    ).filter((row) => row.getAttribute('aria-disabled') !== 'true')
  }

  function onPlainListKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!open || !plainList || (event.target as HTMLElement).id !== fieldId) return
    const rows = rowsOf()
    const lit = activeRow.current && rows.includes(activeRow.current) ? activeRow.current : null
    const from = lit ?? rows.find((row) => row.getAttribute('aria-selected') === 'true') ?? null
    const typed = typeAhead(event, rows, from)
    const index = from ? rows.indexOf(from) : -1
    if (typed) {
      if (typed.row) highlight(typed.row)
    } else if (rows.length === 0) {
      return
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      highlight(rows[(index + 1) % rows.length]!)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      highlight(rows.at(index <= 0 ? -1 : index - 1)!)
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      highlight(rows.at(event.key === 'Home' ? 0 : -1)!)
    } else if (lit && (event.key === 'Enter' || event.key === ' ')) {
      // Picks the row instead of the field's own "Enter closes the list".
      event.preventDefault()
      event.stopPropagation()
      spacePicked.current = event.key === ' '
      lit.click()
      setInstant(true)
    }
  }

  function renderOption(opt: SelectOption) {
    const isSelected = selectedArray.includes(opt.value)
    // With chips, a chosen row is ticked at its right rather than
    // carrying a tick box, and keeps its own visual (an avatar).
    if (multiple && selectionStyle === 'chip') {
      return (
        <ListItemSelected
          className="w-full!"
          key={opt.value}
          mainText={opt.label}
          icon={opt.icon}
          withIcon={Boolean(opt.icon)}
          // A chip's visual is an avatar: Figma's slot for one is 16px.
          imageIcon={Boolean(opt.icon)}
          selected={isSelected}
          onClick={() => selectOption(opt.value)}
        />
      )
    }
    return multiple ? (
      <ListItemMultiSelect
        key={opt.value}
        mainText={opt.label}
        selected={isSelected}
        withCheckbox
        onChange={() => selectOption(opt.value)}
      />
    ) : (
      <ListItemDefault
        className="w-full!"
        key={opt.value}
        mainText={opt.label}
        withIcon={false}
        leadingVisual={opt.icon}
        // While the keys are in use only the row they're on looks hovered.
        state={isSelected && !keyed ? 'hover' : 'rest'}
        selected={isSelected}
        onClick={() => selectOption(opt.value)}
      />
    )
  }

  // The Floating Input's sections: one per group of options, each with a line
  // under it when another follows, then the footer under its own title.
  function floatingSections() {
    const groups: { title?: string; options: SelectOption[] }[] = []
    for (const opt of shownOptions) {
      const last = groups[groups.length - 1]
      if (last && last.title === opt.group) last.options.push(opt)
      else groups.push({ title: opt.group, options: [opt] })
    }
    if (groups.length === 0) groups.push({ options: [] })
    return (
      <>
        {groups.map((group, index) => (
          <FloatingInputSection
            key={group.title ?? index}
            title={group.title}
            border={index < groups.length - 1 || Boolean(footerAction)}
          >
            {group.options.map(renderOption)}
            {index === groups.length - 1 && customValue ? (
              <ListItemDefault
                className="w-full!"
                mainText={`Add “${customValue}”`}
                withIcon={false}
                onClick={() => selectOption(customValue)}
              />
            ) : null}
            {shownOptions.length === 0 && !customValue ? (
              <ListItemDefault withIcon={false} mainText="No matches" disabled />
            ) : null}
          </FloatingInputSection>
        ))}
        {footerAction ? (
          <FloatingInputSection title={footerAction.section}>
            <ListItemDefault
              className="w-full!"
              mainText={footerAction.label}
              icon={footerAction.icon}
              withIcon={!!footerAction.icon}
              onClick={() => {
                setOpen(false)
                footerAction.onClick()
              }}
            />
          </FloatingInputSection>
        ) : null}
      </>
    )
  }

  const triggerState = disabled
    ? 'disabled'
    : hasError
      ? 'error'
      : open
        ? 'focus'
        : selectedArray.length
          ? 'filled'
          : 'placeholder'

  return (
    <div
      ref={wrapperRef}
      className={`relative flex flex-col gap-6 ${className}`}
      onPointerDownCapture={() => (pointerDown.current = true)}
      onPointerUpCapture={() => (pointerDown.current = false)}
      // A press in the open list (its options, footer, or the 5px rim) keeps
      // focus where it is: the list's search, or the field. Otherwise the
      // browser moves focus to the nearest ancestor that takes it, which in a
      // dialog is the dialog box: that reads as focus leaving, the list closes
      // under the press, and the click lands on what's behind (the backdrop,
      // which closes the dialog). The field, its label and the search box
      // still take their own presses.
      onMouseDown={(event) => {
        if (!open) return
        const target = event.target as Element
        if (!target.closest('[role="combobox"], label, input, textarea')) event.preventDefault()
      }}
      onKeyDownCapture={onPlainListKeyDown}
      // Firefox clicks a button when Space is let go, which would open the list again.
      onKeyUpCapture={(event) => {
        if (event.key === ' ' && spacePicked.current) event.preventDefault()
        spacePicked.current = false
      }}
      // Tabbing on to another control closes the list, as a click outside does.
      onBlur={(event) => {
        const next = event.relatedTarget
        if (next instanceof Node && !event.currentTarget.contains(next)) setOpen(false)
      }}
    >
      {showLabel && label && (
        <LabelWrapper label={label} required={required} htmlFor={fieldId} id={labelId} />
      )}

      <SelectionField
        id={fieldId}
        size={size}
        state={triggerState}
        showPrefixIcon={showPrefixIcon && !(selectionStyle === 'chip' && selectedArray.length > 0)}
        prefixIcon={prefixIcon}
        withSelection={withSelection}
        placeholder={placeholder}
        leadingVisual={
          showsValue && showValueIcon
            ? options.find((o) => o.value === selectedArray[0])?.icon
            : undefined
        }
        value={
          withSelection
            ? undefined
            : showsValue && selectedArray[0]
              ? labelFor(selectedArray[0])
              : ''
        }
        search={
          searchable
            ? {
                // A closed single field shows its value; open, it shows what is typed.
                value:
                  open || !showsValue ? query : selectedArray[0] ? labelFor(selectedArray[0]) : '',
                onChange: (text) => {
                  setQuery(text)
                  openList(true, true)
                },
                onKeyDown: onSearchKeyDown,
                // Tabbing in opens it instantly; clicking in fades it in.
                onFocus: () => openList(true, !pointerDown.current),
                placeholder:
                  withSelection && selectedArray.length
                    ? undefined
                    : showsValue && selectedArray[0]
                      ? labelFor(selectedArray[0])
                      : placeholder,
                'aria-label': label,
              }
            : undefined
        }
        tags={
          withSelection
            ? selectedArray.map((v) => {
                const option = options.find((o) => o.value === v)
                const chipIcon = option?.chipIcon ?? option?.icon
                return selectionStyle === 'chip' ? (
                  <Chip
                    key={v}
                    label={labelFor(v)}
                    icon={chipIcon}
                    withIcon={Boolean(chipIcon)}
                    removable
                    onRemove={() => selectOption(v)}
                  />
                ) : (
                  <Tag
                    key={v}
                    label={labelFor(v)}
                    color={SELECTION_TAGS.colour}
                    removable
                    onRemove={() => selectOption(v)}
                  />
                )
              })
            : undefined
        }
        disabled={disabled}
        // A click with no pointer position (detail 0) came from Enter or Space.
        onClick={(event) => {
          // Safari doesn't focus a button on click, and the open list's keys need it.
          if (plainList) event.currentTarget.focus({ preventScroll: true })
          highlight(null)
          openList((was) => !was, event.detail === 0)
        }}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={props['aria-label']}
        aria-labelledby={showLabel && label ? labelId : props['aria-labelledby']}
        aria-invalid={hasError}
        aria-required={required}
        aria-describedby={
          props['aria-describedby'] ??
          ((showHelper || hasError) && displayHelperText ? helperId : undefined)
        }
        groupPosition={groupPosition}
      />

      {mounted && listSearchPlaceholder ? (
        <FloatingInput
          search={
            <FloatingInputSearch
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onListSearchKeyDown}
              placeholder={listSearchPlaceholder}
              aria-label={listSearchLabel ?? (label ? `Search ${label}` : listSearchPlaceholder)}
            />
          }
          // Under the 36px search, so by default the whole panel stays within 249px.
          maxHeight={listMaxHeight}
          listProps={{
            id: listboxId,
            'aria-label': label ?? props['aria-label'],
            'aria-multiselectable': multiple || undefined,
          }}
          // As wide as the field, as in Figma (358 × 358).
          style={{ width: 'auto' }}
          // Figma: 2px under the field (7964:213033 to 7964:213037).
          className={`absolute z-10 left-0 right-0 transition-[opacity,scale] ease-out-strong motion-reduce:scale-100 ${dropUp ? 'bottom-full mb-[2px] origin-bottom' : 'top-full mt-[2px] origin-top'} ${visible ? 'opacity-100 scale-100 duration-150' : 'pointer-events-none opacity-0 scale-[0.96] duration-100'}`}
        >
          {floatingSections()}
        </FloatingInput>
      ) : mounted ? (
        <Slots
          padding="tight"
          shadow="medium"
          scrollable
          // Figma's floating list is inset 5px, a pixel more than a tight slot.
          className={`absolute z-10 left-0 right-0 max-h-[249px] [&>div:first-child]:p-[5px]! transition-[opacity,scale] ease-out-strong motion-reduce:scale-100 ${dropUp ? 'bottom-full mb-[4px] origin-bottom' : 'top-full mt-[4px] origin-top'} ${visible ? 'opacity-100 scale-100 duration-150' : 'pointer-events-none opacity-0 scale-[0.96] duration-100'}`}
        >
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-multiselectable={multiple || undefined}
            // The mouse takes the highlight back when it moves onto a row.
            onPointerMove={(event) => {
              const row = (event.target as HTMLElement).closest('[role="option"]')
              if (activeRow.current && row && row !== activeRow.current) highlight(null)
            }}
            className="flex w-full flex-col gap-[2px]"
          >
            {shownOptions.map((opt, index) => (
              <Fragment key={opt.value}>
                {opt.group && opt.group !== shownOptions[index - 1]?.group ? (
                  <li
                    role="presentation"
                    className="px-[6px] pt-[6px] pb-[2px] text-caption-m leading-17_6 text-text-tertiary"
                  >
                    {opt.group}
                  </li>
                ) : null}
                {renderOption(opt)}
              </Fragment>
            ))}
            {customValue ? (
              <ListItemDefault
                className="w-full!"
                mainText={`Add “${customValue}”`}
                withIcon={false}
                onClick={() => selectOption(customValue)}
              />
            ) : null}
            {shownOptions.length === 0 && !customValue ? (
              <li className="px-[6px] py-[6px] text-body-s text-text-tertiary">No matches</li>
            ) : null}
            {footerAction ? (
              <>
                <li role="presentation" className="-mx-[5px] h-px">
                  <Divider />
                </li>
                <ListItemDefault
                  className="w-full!"
                  mainText={footerAction.label}
                  icon={footerAction.icon}
                  withIcon={!!footerAction.icon}
                  onClick={() => {
                    setOpen(false)
                    footerAction.onClick()
                  }}
                />
              </>
            ) : null}
          </ul>
        </Slots>
      ) : null}

      {name &&
        (Array.isArray(value) ? (
          value.map((v) => <input key={v} type="hidden" name={`${name}[]`} value={v} />)
        ) : (
          <input type="hidden" name={name} value={value} />
        ))}

      {(showHelper || hasError) && displayHelperText && (
        <HelperText id={helperId} state={displayHelperState}>
          {displayHelperText}
        </HelperText>
      )}
    </div>
  )
}

export { InputSelection }
export type { InputSelectionProps, SelectOption }
