'use client'

import { useCallback, useRef, useState, type ReactElement } from 'react'

import { TagPill } from '@/components/applications/tag-pill'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, toAnchor } from '@/components/jobs/floating'
import { Checkbox, TextButton } from '@/components/ui'

import type { AnchorRect } from '@/components/jobs/floating'
import type { Tag } from '@/lib/applications/pipeline'

interface CandidateFilters {
  /** A tag id, or '' for any. */
  tag: string
  followed: boolean
}

interface FilterMenuProps {
  tags: ReadonlyArray<Tag>
  value: CandidateFilters
  onChange: (value: CandidateFilters) => void
  className?: string
}

const NO_FILTERS: CandidateFilters = { tag: '', followed: false }

/**
 * Under the trigger with the right edges level, 3px down, where the jobs
 * page's design (8440:566101) hangs its Filter and Sort menus. Kept inside the
 * window.
 */
function belowRight(anchor: AnchorRect) {
  return (size: { width: number }) => ({
    top: anchor.bottom + 3,
    left: Math.max(8, Math.min(anchor.right - size.width, window.innerWidth - size.width - 8)),
  })
}

/**
 * The toolbar's Filter: candidates you follow, or ones with a tag. The trigger
 * is Figma's Text button, Wrapped, never underlined (Candidate-table-title
 * 9596:450306). The panel is pinned to the window (`Floating`), because the tab
 * bar it sits in clips anything that hangs out of it.
 */
function FilterMenu({ tags, value, onChange, className = '' }: FilterMenuProps): ReactElement {
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const trigger = useRef<HTMLElement>(null)
  const active = (value.tag ? 1 : 0) + (value.followed ? 1 : 0)
  const close = useCallback(() => setAnchor(null), [])

  return (
    <>
      <TextButton
        ref={trigger}
        size="sm"
        wrapped
        underline="never"
        iconLeft={<DashboardIcon name="funnel-outline" size={11} />}
        iconLeftSize={11}
        // With only the icon showing (phones, no filters set), no gap after it.
        className={`${active === 0 ? 'max-sm:gap-0' : ''} ${className}`}
        aria-haspopup="dialog"
        aria-expanded={anchor !== null}
        onClick={(event) => {
          const rect = toAnchor(event.currentTarget.getBoundingClientRect())
          setAnchor((current) => (current ? null : rect))
        }}
      >
        {/* Not in Figma: on phones only the icon and the count show; the
            word stays for screen readers. */}
        <span className="max-sm:sr-only">Filter{active > 0 ? ' · ' : ''}</span>
        {active > 0 ? active : null}
      </TextButton>
      {anchor ? (
        <Floating
          anchor={anchor}
          place={belowRight(anchor)}
          inside={[trigger]}
          returnFocus={() => trigger.current}
          onClose={close}
          focusFirstItem={false}
        >
          {/* Not in Figma: this panel predates the design's filter menu. */}
          <div
            role="dialog"
            aria-label="Filter candidates"
            className="flex w-[240px] flex-col gap-[10px] rounded-lg-10 bg-bg-primary p-[10px] shadow-md outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
          >
            <Checkbox
              label="Following"
              checked={value.followed}
              onChange={(event) => onChange({ ...value, followed: event.target.checked })}
            />
            <p className="text-caption-m text-text-secondary">Tag</p>
            <ul className="flex max-h-[160px] flex-col gap-[6px] overflow-y-auto">
              {tags.map((tag) => (
                <li key={tag.id} className="flex items-center gap-[8px]">
                  <Checkbox
                    size="sm"
                    aria-label={tag.name}
                    checked={value.tag === tag.id}
                    onChange={(event) =>
                      onChange({ ...value, tag: event.target.checked ? tag.id : '' })
                    }
                  />
                  <TagPill tag={tag} size="sm" />
                </li>
              ))}
              {tags.length === 0 ? (
                <li className="text-body-s text-text-secondary">No tags yet.</li>
              ) : null}
            </ul>
            {active > 0 ? (
              <TextButton size="sm" onClick={() => onChange(NO_FILTERS)}>
                Clear filters
              </TextButton>
            ) : null}
          </div>
        </Floating>
      ) : null}
    </>
  )
}

export { FilterMenu, NO_FILTERS, belowRight }
export type { CandidateFilters, FilterMenuProps }
