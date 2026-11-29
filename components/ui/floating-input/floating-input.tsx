'use client'

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react'

import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { HIDE_NATIVE, Scrollbar } from '../list/scrollbar'
import { ScrollFade } from '../slots/slots'

import { FloatingPanelContext } from './floating-input-search'
import {
  FLOATING_HEADER_NAV_ICONS,
  FLOATING_PANEL,
  type FloatingHeaderNavigation,
  type FloatingHeaderSize,
  type FloatingSubHeaderSize,
} from './floating-input.figma'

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
  /** Figma's panel is 246px wide. */
  width?: number
  /**
   * Past this height the sections scroll, with Figma's scrollbar on the right
   * ("scrollbar") and the fade at the bottom while there's more below ("More ??").
   */
  maxHeight?: number
  /**
   * Props for the element holding the sections. It's a listbox by default,
   * since the list items are options: name it with `aria-label`, and set
   * `aria-multiselectable` for checkboxes.
   */
  listProps?: HTMLAttributes<HTMLDivElement>
}

/**
 * The panel menus, pickers and filters open in. Figma: Inputs/Floating Input ↕️
 * (7499:174620), values in floating-input.figma.ts.
 *
 * It only draws the panel: put it in a popover (the jobs page's `Floating`)
 * to place it, close it and move between its items with the arrow keys.
 */
function FloatingInput({
  header,
  subHeader,
  search,
  children,
  width = FLOATING_PANEL.width,
  maxHeight,
  listProps,
  autoFocusSearch = true,
  className = '',
  style,
  onMouseDown,
  ...props
}: FloatingInputProps): ReactNode {
  const listRef = useRef<HTMLDivElement>(null)
  const panelContext = useMemo(() => ({ autoFocus: autoFocusSearch }), [autoFocusSearch])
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

  const panelStyle: CSSProperties = { width, ...style }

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
        onMouseDown={keepSearchFocused}
        className={`relative flex flex-col overflow-clip rounded-t-lg-10 rounded-b-lg-12 bg-bg-light px-[1px] pt-[1px] pb-[5px] shadow-slots-small outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium ${className}`}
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
              {...listRest}
              ref={listRef}
              className={`flex flex-col ${scrolls ? `overflow-y-auto ${HIDE_NATIVE}` : ''} ${listClassName}`}
              style={scrolls ? { maxHeight, ...listStyle } : listStyle}
            >
              {children}
            </div>
            {scrolls ? <Scrollbar target={listRef} /> : null}
          </div>
        ) : null}
        {scrolls && overflowing ? <ScrollFade edge="bottom" hidden={atBottom} /> : null}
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
      className={`flex shrink-0 flex-col pt-[4px] ${border ? 'border-b border-border-transparent-light' : ''} ${className}`}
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
