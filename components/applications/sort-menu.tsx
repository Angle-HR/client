'use client'

import { useCallback, useRef, useState, type ReactElement } from 'react'

import { belowRight } from '@/components/applications/filter-menu'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, toAnchor } from '@/components/jobs/floating'
import { ListItemSelected, TextButton } from '@/components/ui'
import { FloatingHeader, FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'

import type { AnchorRect } from '@/components/jobs/floating'

interface SortMenuProps {
  /** Oldest first instead of the server's newest first. */
  oldestFirst: boolean
  onChange: (oldestFirst: boolean) => void
  className?: string
}

const DIRECTIONS = [
  { oldestFirst: true, label: 'Ascending Order', icon: 'bars-arrow-up-solid' },
  { oldestFirst: false, label: 'Descending Order', icon: 'bars-arrow-down-solid' },
] as const

/**
 * The toolbar's Sort. The trigger is Figma's Text button, Wrapped, never
 * underlined (Candidate-table-title 9596:450307). Figma has no sort menu for
 * candidates, so this is the jobs page's "Sort by" menu (8440:566101) with the
 * one order the list has: date applied, either way. Picking keeps it open, as
 * on the jobs page.
 */
function SortMenu({ oldestFirst, onChange, className = '' }: SortMenuProps): ReactElement {
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const trigger = useRef<HTMLElement>(null)
  const close = useCallback(() => setAnchor(null), [])

  return (
    <>
      <TextButton
        ref={trigger}
        size="sm"
        wrapped
        underline="never"
        // Figma 9596:450307 (updated 19 Dec): the 11px bars-arrow-up, as Filter's funnel.
        iconLeft={<DashboardIcon name="bars-arrow-up-solid" size={11} />}
        iconLeftSize={11}
        // With only the icon showing (phones), no gap after it.
        className={`max-sm:gap-0 ${className}`}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={(event) => {
          const rect = toAnchor(event.currentTarget.getBoundingClientRect())
          setAnchor((current) => (current ? null : rect))
        }}
      >
        {/* Not in Figma: icon only on phones, the word kept for screen readers. */}
        <span className="max-sm:sr-only">Sort</span>
      </TextButton>
      {anchor ? (
        <Floating
          anchor={anchor}
          place={belowRight(anchor)}
          inside={[trigger]}
          returnFocus={() => trigger.current}
          onClose={close}
        >
          <FloatingInput
            width={220}
            header={<FloatingHeader title="Sort by" navigation="close" onNavigate={close} />}
            listProps={{ 'aria-label': 'Sort by' }}
          >
            <FloatingInputSection border>
              <ListItemSelected
                icon={<DashboardIcon name="calendar-solid" size={14} />}
                mainText="Date applied"
                selected
                onClick={() => {}}
              />
            </FloatingInputSection>
            <FloatingInputSection>
              {DIRECTIONS.map((row) => (
                <ListItemSelected
                  key={row.label}
                  icon={<DashboardIcon name={row.icon} size={14} />}
                  mainText={row.label}
                  selected={oldestFirst === row.oldestFirst}
                  onClick={() => onChange(row.oldestFirst)}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

export { SortMenu }
export type { SortMenuProps }
