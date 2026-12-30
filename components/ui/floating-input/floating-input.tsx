'use client'

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'

import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { HIDE_NATIVE, Scrollbar } from '../list/scrollbar'
import { useTypeAhead } from '../shared/use-type-ahead'
import { ScrollFade } from '../slots/slots'

import { FloatingPanelContext } from './floating-input-search'
import {
  FLOATING_HEADER_NAV_ICONS,
  FLOATING_PANEL,
  FLOATING_SCROLL,
  type FloatingHeaderNavigation,
  type FloatingHeaderSize,
  type FloatingSubHeaderSize,
} from './floating-input.figma'

/** How much of the list the bottom fade covers: it also lies over the panel's own padding. */
const FADE_OVER_LIST = FLOATING_SCROLL.fade.height - FLOATING_PANEL.padding.bottom

/** An unprefixed position utility, e.g. `absolute` or `!fixed`. */
const POSITION_CLASS = /(?:^|\s)!?(?:static|fixed|absolute|relative|sticky)(?=\s|$)/

interface FloatingInputProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Figma's "Show Header": a `FloatingHeader`. */
  header?: ReactNode
  /** Figma's "Show Sub-Header": a `FloatingSubHeader`, under the header. */
  subHeader?: ReactNode
  /**
   * Figma's "✨ Input": a `FloatingInputSearch`. Medium is 36px tall here, and
   * it's always Clicked, as in Figma's panels: it takes focus when the panel
   * opens and keeps it when you click elsewhere in the panel.
   */
  search?: ReactNode
  /**
   * Focus the search when the panel opens. On by default; turn it off for a
   * panel that's always on the page, so it doesn't take focus on load.
   */
  autoFocusSearch?: boolean
  /** The sections (Figma's ✨ ITEM 0–3): `FloatingInputSection`s holding list items. */
  children?: ReactNode
  /**
   * Under the list and outside it, for what isn't one of its options: a
   * section with a checkbox, say. It doesn't scroll with the list.
   */
  footer?: ReactNode
  /** Figma's panel is 246px wide. */
  width?: number
  /**
   * Past this height the sections scroll, with Figma's scrollbar on the right
   * ("scrollbar") and the fade at the bottom while there's more below ("More ??").
   */
  maxHeight?: number
  /**
   * Figma's "More ??": the fade at the bottom of a scrolling list while
   * there's more below. On by default; the time input's list turns it off, as
   * its Figma does.
   */
  fade?: boolean
  /**
   * Props for the element holding the sections. It's a listbox by default,
   * since the list items are options: name it with `aria-label`, and set
   * `aria-multiselectable` for checkboxes.
   */
  listProps?: HTMLAttributes<HTMLDivElement>
  /**
   * Not in Figma: the id of a row to highlight when the panel opens, for a
   * panel opened from the keyboard (a menu's first row, or the row a submenu
   * came back to). Left out, nothing is highlighted until a key is pressed.
   */
  initialActiveId?: string
}

/**
 * The panel menus, pickers and filters open in. Figma: Inputs/Floating Input ↕️
 * (7499:174620), values in floating-input.figma.ts.
 *
 * With a search, the arrow keys move a highlight through the list items while
 * focus stays in the search, and Enter picks the highlighted item, or the only
 * one left. Without a search, the list itself takes focus and the same keys
 * (and Space), and typing a letter goes to the next row that starts with it.
 * Put it in a popover (the jobs page's `Floating`) to place it
 * and close it.
 */
function FloatingInput({
  header,
  subHeader,
  search,
  children,
  footer,
  width = FLOATING_PANEL.width,
  maxHeight,
  fade = true,
  listProps,
  autoFocusSearch = true,
  initialActiveId,
  className = '',
  style,
  onMouseDown,
  onKeyDown,
  onPointerMove,
  ...props
}: FloatingInputProps): ReactNode {
  const listRef = useRef<HTMLDivElement>(null)
  const generatedListId = useId()
  const listId = listProps?.id ?? generatedListId
  const hasList = Boolean(children)
  const hasSearch = Boolean(search)
  const panelContext = useMemo(
    () => ({ autoFocus: autoFocusSearch, listId: hasList ? listId : undefined }),
    [autoFocusSearch, hasList, listId],
  )
  // The row the arrow keys have highlighted. It's marked in the DOM, since the
  // rows are the caller's: `data-active` gives it the hover look, and the
  // search points screen readers at it with aria-activedescendant.
  const active = useRef<{ row: HTMLElement | null; auto: boolean; pointed: HTMLElement | null }>({
    row: null,
    auto: false,
    pointed: null,
  })
  const optionCount = useRef(0)
  const typeAhead = useTypeAhead()
  const [overflowing, setOverflowing] = useState(false)
  const [atBottom, setAtBottom] = useState(true)
  const scrolls = maxHeight !== undefined

  useEffect(() => {
    const element = listRef.current
    if (!scrolls || !element) return
    function update() {
      if (!element) return
      setOverflowing(element.scrollHeight > element.clientHeight + 1)
      setAtBottom(element.scrollTop + element.clientHeight >= element.scrollHeight - 1)
    }
    update()
    element.addEventListener('scroll', update, { passive: true })
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(element)
    for (const child of Array.from(element.children)) observer.observe(child)
    return () => {
      element.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [scrolls])

  function options(): HTMLElement[] {
    const list = listRef.current
    if (!list) return []
    return Array.from(list.querySelectorAll<HTMLElement>('[role="option"]')).filter(
      (row) => row.getAttribute('aria-disabled') !== 'true' && !row.closest('[hidden]'),
    )
  }

  function searchField(): HTMLInputElement | null {
    return (
      listRef.current
        ?.closest('[data-floating-panel]')
        ?.querySelector('input[data-floating-search]') ?? null
    )
  }

  // Where the arrow keys are pressed: the search, or the list itself when
  // there's no search (it's focusable then).
  function keyTarget(): HTMLElement | null {
    return searchField() ?? (hasSearch ? null : listRef.current)
  }

  function highlight(row: HTMLElement | null, { auto = false, reveal = false } = {}) {
    const current = active.current
    if (current.row && current.row !== row) current.row.removeAttribute('data-active')
    current.row = row
    current.auto = auto && row !== null
    const field = keyTarget()
    if (!row) {
      field?.removeAttribute('aria-activedescendant')
      return
    }
    if (!row.id) row.id = `${listId}-option-${(optionCount.current += 1)}`
    // Rows change at once while the keys are in use (see ROW_MOTION).
    listRef.current?.setAttribute('data-keyboard', '')
    row.setAttribute('data-active', '')
    field?.setAttribute('aria-activedescendant', row.id)
    const list = listRef.current
    if (!reveal || !list || !scrolls) return
    // Scroll the list, not the page, to show the row clear of the bottom fade.
    const box = list.getBoundingClientRect()
    const rect = row.getBoundingClientRect()
    if (rect.top < box.top) list.scrollTop -= box.top - rect.top
    else {
      const bottom = box.bottom - (fade ? FADE_OVER_LIST : 0)
      if (rect.bottom > bottom) list.scrollTop += rect.bottom - bottom
    }
  }

  // Opened from the keyboard: start on the row asked for.
  useEffect(() => {
    if (!initialActiveId) return
    const row = options().find((option) => option.id === initialActiveId)
    if (row) highlight(row, { reveal: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the panel opens
  }, [])

  // When the list changes: drop a highlight whose row has gone, and highlight
  // the only row a search leaves, since Enter picks it. A menu that just has one
  // row opens with it at rest.
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    function sync() {
      const rows = options()
      const { row, auto } = active.current
      const found = rows.length === 1 && Boolean(searchField()?.value.trim())
      if (row && (!rows.includes(row) || (auto && !found))) highlight(null)
      if (!active.current.row && found) highlight(rows[0] ?? null, { auto: true })
    }
    sync()
    if (typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(sync)
    observer.observe(list, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-disabled', 'hidden'],
    })
    return () => observer.disconnect()
  })

  // In the search: ↓ and ↑ move the highlight, wrapping round at the ends as
  // the jobs page's menus do; Enter clicks the highlighted row, or the only one.
  // Without a search the list takes focus and the same keys, plus Space and
  // typing a row's first letters.
  function moveWithKeys(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    if (event.defaultPrevented || event.nativeEvent.isComposing) return
    const target = event.target as HTMLElement
    const onList = !hasSearch && target === listRef.current
    if (!onList && !target.matches('input[data-floating-search]')) return
    const rows = options()
    const { row: lit, pointed } = active.current
    const from = lit ?? (pointed && rows.includes(pointed) ? pointed : null)
    const typed = onList ? typeAhead(event, rows, from) : null
    if (typed) {
      if (typed.row) highlight(typed.row, { reveal: true })
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (rows.length === 0) return
      event.preventDefault()
      const down = event.key === 'ArrowDown'
      const index = from ? rows.indexOf(from) : -1
      const next =
        index === -1
          ? down
            ? 0
            : rows.length - 1
          : (index + (down ? 1 : -1) + rows.length) % rows.length
      highlight(rows[next] ?? null, { reveal: true })
    } else if (onList && (event.key === 'Home' || event.key === 'End')) {
      // In a search, Home and End move the caret instead.
      if (rows.length === 0) return
      event.preventDefault()
      highlight(rows.at(event.key === 'Home' ? 0 : -1) ?? null, { reveal: true })
    } else if (event.key === 'Enter' || (onList && event.key === ' ')) {
      const pick = lit && rows.includes(lit) ? lit : rows.length === 1 ? rows[0] : null
      if (!pick) return
      event.preventDefault()
      pick.click()
    }
  }

  // Moving the pointer onto another row hands the highlight back to the
  // mouse, so only one row looks hovered; the arrow keys carry on from it.
  function followPointer(event: PointerEvent<HTMLDivElement>) {
    onPointerMove?.(event)
    const row = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]')
    if (!row || !listRef.current?.contains(row)) return
    active.current.pointed = row
    listRef.current?.removeAttribute('data-keyboard')
    if (active.current.row && active.current.row !== row) highlight(null)
  }

  const panelStyle: CSSProperties = { width, ...style }
  // The panel is relative, for its scrollbar and fade. A position class in
  // `className` (absolute, fixed…) replaces it: both are utilities of equal
  // weight, so passing one alongside `relative` wouldn't reliably win.
  const position = POSITION_CLASS.test(className) ? '' : 'relative'

  // Clicking a list item, a title or the panel's edge keeps the cursor in the
  // search, so you can carry on typing. Other text fields still take focus.
  function keepSearchFocused(event: MouseEvent<HTMLDivElement>) {
    onMouseDown?.(event)
    if (event.defaultPrevented || event.button !== 0) return
    const field = event.currentTarget.querySelector<HTMLInputElement>('input[data-floating-search]')
    if (!field || field.readOnly || field.disabled) return
    const target = event.target as HTMLElement
    if (target === field || target.closest('input, textarea, select, [contenteditable="true"]'))
      return
    event.preventDefault()
    if (document.activeElement !== field) field.focus({ preventScroll: true })
  }
  const { className: listClassName = '', style: listStyle, ...listRest } = listProps ?? {}

  return (
    <FloatingPanelContext.Provider value={panelContext}>
      {/* Figma: padding 1/1/5/1, corners 10 top and 12 bottom, bg/light, a
          0.5px inside stroke in border/Transparent/medium drawn as an inset
          outline (no layout space), general shadow/small, clipped. */}
      <div
        {...props}
        data-floating-panel=""
        onMouseDown={keepSearchFocused}
        onKeyDown={moveWithKeys}
        onPointerMove={followPointer}
        className={`${position} flex flex-col overflow-clip rounded-t-lg-10 rounded-b-lg-12 bg-bg-light px-[1px] pt-[1px] pb-[5px] shadow-slots-small outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium ${className}`}
        style={panelStyle}
      >
        {header}
        {subHeader}
        {search}
        {children ? (
          // Figma's section-wrapper, with the scrollbar over its right edge.
          <div className="relative flex min-h-0 flex-col">
            <div
              role="listbox"
              // Not in Figma: with no search, the list itself takes focus
              // and the arrow keys; the highlighted row shows where you are.
              // Scrolling past its end doesn't carry on into the page.
              tabIndex={hasSearch ? undefined : 0}
              {...listRest}
              id={listId}
              ref={listRef}
              className={`flex flex-col ${hasSearch ? '' : 'outline-none'} ${scrolls ? `overflow-y-auto overscroll-contain ${HIDE_NATIVE}` : ''} ${listClassName}`}
              style={scrolls ? { maxHeight, ...listStyle } : listStyle}
            >
              {children}
            </div>
            {scrolls ? <Scrollbar target={listRef} /> : null}
          </div>
        ) : null}
        {footer}
        {scrolls && fade && overflowing ? <ScrollFade edge="bottom" hidden={atBottom} /> : null}
      </div>
    </FloatingPanelContext.Provider>
  )
}

interface FloatingInputSectionProps {
  /** Figma's "Show Title": the section's name, shown in a `FloatingSubHeader`. */
  title?: string
  /** Figma's "with border": a line under the section, and a taller title. */
  border?: boolean
  /** The list items. */
  children: ReactNode
  className?: string
}

/**
 * A group of list items under a small grey title. Figma: Inputs/.Subcomponents/
 * Floating Input Section (7408:171189): 4px on top, the title, then the items
 * 4px in from each side with 2px between them.
 */
function FloatingInputSection({
  title,
  border = false,
  children,
  className = '',
}: FloatingInputSectionProps): ReactNode {
  const titleId = useId()
  return (
    <div
      role="group"
      aria-labelledby={title ? titleId : undefined}
      className={`flex shrink-0 flex-col pt-[4px] ${border ? 'border-b border-border-transparent-light pb-[4px]' : ''} ${className}`}
    >
      {title ? (
        <FloatingSubHeader id={titleId} size={border ? 'medium' : 'small'}>
          {title}
        </FloatingSubHeader>
      ) : null}
      <ul role="presentation" className="flex flex-col gap-[2px] px-[4px]">
        {children}
      </ul>
    </div>
  )
}

interface FloatingSubHeaderProps {
  /** The title, one line with an ellipsis. */
  children: ReactNode
  /** Figma's Size: Small is 21px tall, Medium 27. */
  size?: FloatingSubHeaderSize
  /** Figma's "With Icon": a small chevron at the right. */
  icon?: boolean
  /** Figma's "Underline": a line under it. */
  underline?: boolean
  id?: string
  className?: string
}

// Figma hugs a 7px cap-height title; the browser's trimmed text is 7.27px, so
// the heights are set. The underline is counted in the layout, so it adds 1.
const SUB_HEADER_HEIGHT: Record<string, string> = {
  small: 'h-[21px]',
  'small-icon': 'h-[24px]',
  medium: 'h-[27px]',
  'medium-icon': 'h-[30px]',
  'small-line': 'h-[22px]',
  'small-icon-line': 'h-[25px]',
  'medium-line': 'h-[28px]',
  'medium-icon-line': 'h-[31px]',
}

/**
 * A section title. Figma: Inputs/.Subcomponents/Floating Sub-Header
 * (8006:334025): Inter/Caption/S/Medium in text/Tetiary, 10px in from the
 * left and 8 from the right.
 */
function FloatingSubHeader({
  children,
  size = 'small',
  icon = false,
  underline = false,
  id,
  className = '',
}: FloatingSubHeaderProps): ReactNode {
  const key = `${size}${icon ? '-icon' : ''}${underline ? '-line' : ''}`
  return (
    <div
      id={id}
      className={`flex shrink-0 items-center gap-[10px] pr-[8px] pl-[10px] ${SUB_HEADER_HEIGHT[key]} ${underline ? 'border-b border-border-transparent-light' : ''} ${className}`}
    >
      <span className="min-w-0 flex-1 truncate-cap text-trim-cap text-caption-s font-medium text-text-tertiary">
        {children}
      </span>
      {icon ? (
        <span data-part="icon" className="inline-flex shrink-0 text-text-light">
          <MaskIcon src="/dashboard/icons/chevron-down-outline.svg" size={10} />
        </span>
      ) : null}
    </div>
  )
}

interface FloatingHeaderProps {
  /** The title, one line with an ellipsis. */
  title: ReactNode
  /** Figma's Size: Large is at least 32px tall, Small 29. */
  size?: FloatingHeaderSize
  /** Figma's ↔️ Navigation: a back or close button before the title. */
  navigation?: FloatingHeaderNavigation
  /** Called by the back or close button. */
  onNavigate?: () => void
  /** Names the back or close button. Defaults to "Back" or "Close". */
  navigationLabel?: string
  /** Figma's "Show Icon": a 16px icon before the title. */
  icon?: ReactNode
  /** Figma's "Show Button": a 24px `IconButton` (light-w-hover) after the title. */
  action?: ReactNode
  className?: string
}

const HEADER_PADDING: Record<FloatingHeaderSize, Record<'none' | 'nav', string>> = {
  large: { none: 'py-[4px] pr-[4px] pl-[8px] gap-[4px]', nav: 'p-[4px] gap-[4px]' },
  small: { none: 'py-[4px] pr-[4px] pl-[8px] gap-[4px]', nav: 'p-[2px] gap-[2px]' },
}

/**
 * The panel's title bar. Figma: Inputs/.Subcomponents/Header (8006:334140),
 * with a line under it.
 */
function FloatingHeader({
  title,
  size = 'large',
  navigation = 'none',
  onNavigate,
  navigationLabel,
  icon,
  action,
  className = '',
}: FloatingHeaderProps): ReactNode {
  const large = size === 'large'
  return (
    <div
      className={`flex shrink-0 items-center border-b border-border-transparent-light ${large ? 'min-h-[32px]' : 'min-h-[29px]'} ${HEADER_PADDING[size][navigation === 'none' ? 'none' : 'nav']} ${className}`}
    >
      {navigation !== 'none' ? (
        <IconButton
          variant="light-w-hover"
          size="sm"
          aria-label={navigationLabel ?? (navigation === 'back' ? 'Back' : 'Close')}
          onClick={onNavigate}
          icon={
            <MaskIcon
              src={`/dashboard/icons/${FLOATING_HEADER_NAV_ICONS[navigation]}-${large ? 'outline' : 'solid'}.svg`}
              size={14}
            />
          }
        />
      ) : null}
      {icon ? (
        <span className="inline-flex size-[16px] shrink-0 items-center justify-center">{icon}</span>
      ) : null}
      <span
        className={`min-w-0 flex-1 truncate-cap text-trim-cap font-medium ${large ? 'text-body-s text-text-primary' : 'text-body-xs text-text-secondary'}`}
      >
        {title}
      </span>
      {action}
    </div>
  )
}

export { FloatingHeader, FloatingInput, FloatingInputSection, FloatingSubHeader }
export type {
  FloatingHeaderProps,
  FloatingInputProps,
  FloatingInputSectionProps,
  FloatingSubHeaderProps,
}
