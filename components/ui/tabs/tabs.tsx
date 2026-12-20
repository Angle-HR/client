'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'

import { TabItem } from './tab-item'
import { cutEdges, fadeMask, revealScroll, type Edges } from './tab-scroll'

interface TabOption<Key extends string = string> {
  key: Key
  label: string
  count?: number
}

type TabGap = 0 | 4

const TAB_GAP: Record<TabGap, string> = { 0: 'gap-0', 4: 'gap-[4px]' }

interface TabsProps<Key extends string = string> {
  /** The tabs, in order: a key, a label and an optional count. */
  tabs: ReadonlyArray<TabOption<Key>>
  /** Key of the selected tab. One tab is always selected. */
  value: Key
  /** Called with the tab's key on click, arrow keys, Home and End. */
  onValueChange: (key: Key) => void
  /** Sits before the tabs — the view switcher in the jobs bar. */
  leading?: ReactNode
  /** Sits right after the last tab, outside the tab list — the candidates bar's add-stage button. */
  afterTabs?: ReactNode
  /** Right-aligned actions — Filter, Sort and the view toggle in the jobs bar. */
  trailing?: ReactNode
  /**
   * Space between tabs. Figma's Tab/Tab (the jobs bar) has 4px; the
   * candidates bar (Candidate-table-title) has none.
   */
  tabGap?: TabGap
  /**
   * `tab`: Figma's Tab/Tab, a 41px bar on a 0.5px line. `selection`: ATS/Selection
   * (10051:415884), the candidate panel's: 6px above a 37px row, tabs 6px in
   * from the sides with no gap, on a 1px border/Transparent/medium line that
   * counts in its 44px.
   */
  bar?: 'tab' | 'selection'
  /** Names the tab list for screen readers. */
  'aria-label'?: string
  className?: string
}

/**
 * A tab bar with optional leading and trailing slots. Figma: Tab/Tab
 * (7229:133362), values in tabs.figma.ts.
 *
 * The bar is 41px with its 37px row seated on the bottom hairline, so the
 * selected tab's underline lands on top of it.
 *
 * Not in Figma: when the tabs don't fit, they scroll sideways in their own
 * space (the trailing actions never shrink), a 24px fade marks each edge where
 * tabs are cut off, and the selected tab is scrolled into view.
 */
function Tabs<Key extends string = string>({
  tabs,
  value,
  onValueChange,
  leading,
  afterTabs,
  trailing,
  tabGap = 4,
  bar = 'tab',
  className = '',
  ...props
}: TabsProps<Key>): ReactNode {
  const selection = bar === 'selection'
  const listRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState<Edges>({ start: false, end: false })

  const measure = useCallback(() => {
    const area = scrollRef.current
    if (!area) return
    const next = cutEdges(area.scrollLeft, area.clientWidth, area.scrollWidth)
    setEdges((current) =>
      current.start === next.start && current.end === next.end ? current : next,
    )
  }, [])

  // Re-measure when the bar or its tabs change size. The slot after the tabs
  // can arrive later (once permissions load), so its presence restarts this.
  const hasAfterTabs = Boolean(afterTabs)
  useEffect(() => {
    const area = scrollRef.current
    if (!area) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(area)
    for (const child of area.children) observer.observe(child)
    return () => observer.disconnect()
  }, [measure, hasAfterTabs])

  // Keep the selected tab in view, clear of the fades. No animation: tabs are
  // changed often, by click and by arrow key.
  const tabCount = tabs.length
  useLayoutEffect(() => {
    const area = scrollRef.current
    const tab = area?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if (!area || !tab) return
    const box = area.getBoundingClientRect()
    const rect = tab.getBoundingClientRect()
    const start = rect.left - box.left + area.scrollLeft
    const next = revealScroll(
      start,
      start + rect.width,
      area.scrollLeft,
      area.clientWidth,
      area.scrollWidth,
    )
    if (next !== area.scrollLeft) area.scrollLeft = next
  }, [value, tabCount])

  const mask = fadeMask(edges)

  // Arrow keys move between tabs and select as they go, per the WAI-ARIA tabs
  // pattern with automatic activation.
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((tab) => tab.key === value)
    let next = index
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    else return

    const target = tabs[next]
    if (!target) return
    event.preventDefault()
    onValueChange(target.key)
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }

  return (
    // Figma: 41px, clips its content, a 0.5px bottom stroke inside. It's an
    // inset shadow because browsers round a 0.5px border up to a whole pixel
    // on 1x screens. The 37px row sits on the bottom edge.
    <div
      className={`flex w-full shrink-0 items-end justify-between overflow-clip ${selection ? 'h-[44px] border-b border-border-transparent-medium bg-bg-secondary' : 'h-[41px] shadow-[inset_0_-0.5px_0_0_var(--color-border-transparent-medium)]'} ${className}`}
    >
      {/* Figma "stepper-wrapper": 7px each side, leading slot then the tabs, no gap;
          anything after the tabs follows the last one with no gap either. */}
      <div className={`flex h-[37px] min-w-0 items-center ${selection ? 'px-[6px]' : 'px-[7px]'}`}>
        {leading ? <div className="flex shrink-0 items-center">{leading}</div> : null}
        {/* Not in Figma: the tabs and the slot after them scroll sideways
            when they don't fit, with no scrollbar, and fade where cut off. */}
        <div
          ref={scrollRef}
          data-cut-start={edges.start || undefined}
          data-cut-end={edges.end || undefined}
          onScroll={measure}
          style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
          className="flex min-w-0 items-center overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div
            ref={listRef}
            role="tablist"
            aria-label={props['aria-label']}
            className={`flex shrink-0 items-center ${selection ? '' : TAB_GAP[tabGap]}`}
            onKeyDown={handleKeyDown}
          >
            {tabs.map((tab) => (
              <TabItem
                key={tab.key}
                label={tab.label}
                count={tab.count}
                selected={tab.key === value}
                onClick={() => onValueChange(tab.key)}
              />
            ))}
          </div>
          {afterTabs ? <div className="flex shrink-0 items-center">{afterTabs}</div> : null}
        </div>
      </div>
      {trailing ? (
        // Figma: 10px each side, actions 2px apart, centred on the row.
        <div className="flex h-[37px] shrink-0 items-center gap-[2px] px-[10px]">{trailing}</div>
      ) : null}
    </div>
  )
}

export { Tabs }
export type { TabOption, TabsProps }
