'use client'

import { useRef, type KeyboardEvent, type ReactElement } from 'react'

type JobTab = 'description' | 'application'

const TABS: ReadonlyArray<{ key: JobTab; label: string }> = [
  { key: 'description', label: 'Job description' },
  { key: 'application', label: 'Application form' },
]

interface JobTabsProps {
  /** Tab ids are `<idPrefix>-<key>`, and their panels' `<idPrefix>-<key>-panel`. */
  idPrefix: string
  value: JobTab
  onValueChange: (tab: JobTab) => void
}

/**
 * The public job page's own tabs, not the dashboard's Tab/Tab. Figma: Tabs
 * (9328:560487): 34px, a 1px line under each inside its height, blue when
 * selected, bg/primary on hover, 30ms ease in on a click. The last one fills
 * the row. Not in Figma: keyboard focus shows as Hover does,
 * and the tabs grow with the page from 1600px.
 */
function JobTabs({ idPrefix, value, onValueChange }: JobTabsProps): ReactElement {
  const list = useRef<HTMLDivElement>(null)

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const last = TABS.length - 1
    const index = TABS.findIndex((tab) => tab.key === value)
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key]
    const target = next === undefined ? undefined : TABS[next]
    if (next === undefined || !target) return
    event.preventDefault()
    onValueChange(target.key)
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <div
      ref={list}
      role="tablist"
      aria-label="Job"
      onKeyDown={handleKeyDown}
      className="flex w-full py-[10px] md:px-[18px]"
    >
      {TABS.map(({ key, label }) => {
        const selected = key === value
        return (
          <button
            key={key}
            type="button"
            role="tab"
            id={`${idPrefix}-${key}`}
            aria-controls={`${idPrefix}-${key}-panel`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onValueChange(key)}
            className={`flex h-[34px] cursor-pointer items-center border-b px-[12px] pt-px text-[14px] font-medium whitespace-nowrap text-text-primary min-[100rem]:h-[38px] min-[100rem]:text-[15px] transition-[border-color] duration-[30ms] ease-figma-in outline-none last:flex-1 hover:bg-bg-primary focus-visible:bg-bg-primary ${
              selected ? 'border-border-blue-accent' : 'border-border-transparent-medium'
            }`}
          >
            <span className="text-trim-cap">{label}</span>
          </button>
        )
      })}
    </div>
  )
}

export { JobTabs }
export type { JobTab, JobTabsProps }
