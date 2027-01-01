'use client'

import { useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react'

import { StageAvatar } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, toAnchor, underOrOver, type AnchorRect } from '@/components/jobs/floating'
import { ListItemDefault } from '@/components/ui'
import { TextButton } from '@/components/ui/button'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { HoverTooltip } from '@/components/ui/tooltip'
import { useOtherApplications } from '@/lib/queries'

import type { CandidateRow, PersonApplication } from '@/lib/candidates/api'

/** The most jobs the tip on "+2" names. One more is named too: "and 1 more" takes the same line. */
const MOST_NAMED = 5
/** From this many jobs on, the menu has a search. */
const SEARCH_FROM = 8
const MENU_WIDTH = 300

/** The jobs behind "+2": one on a line, several as a list, a long one cut short. */
function OtherJobsTip({
  jobs,
  off,
  children,
}: {
  jobs: string[]
  off: boolean
  children: ReactNode
}): ReactElement {
  const [first, ...rest] = jobs
  if (first === undefined) return <>{children}</>
  if (rest.length === 0) {
    return (
      <HoverTooltip label={`Also applied for ${first}`} off={off}>
        {children}
      </HoverTooltip>
    )
  }
  const named = jobs.length <= MOST_NAMED + 1 ? jobs : jobs.slice(0, MOST_NAMED)
  const more = jobs.length - named.length
  return (
    <HoverTooltip
      off={off}
      label="Also applied for"
      subText={
        <>
          {named.map((title, index) => (
            <span key={index} className="block max-w-[220px] truncate-cap">
              {title}
            </span>
          ))}
          {more > 0 ? <span className="block">and {more} more</span> : null}
        </>
      }
    >
      {children}
    </HoverTooltip>
  )
}

interface ApplicationsMenuProps {
  anchor: AnchorRect
  button: RefObject<HTMLElement | null>
  /** The application on the row or in the profile. It comes first. */
  current: PersonApplication
  /** Ticks the current one, in the profile, where it's already open. */
  tickCurrent?: boolean
  others: PersonApplication[] | undefined
  /** They couldn't be loaded; picking the message asks again. */
  onRetry?: () => void
  onPick: (application: PersonApplication) => void
  onClose: () => void
}

/**
 * Everything one person applied for, each with its stage, to open the one you
 * want. Not in Figma: its Floating input panel and List items, as the app's
 * other menus.
 */
function ApplicationsMenu({
  anchor,
  button,
  current,
  tickCurrent = false,
  others,
  onRetry,
  onPick,
  onClose,
}: ApplicationsMenuProps): ReactNode {
  const [query, setQuery] = useState('')
  const all = [current, ...(others ?? [])]
  const term = query.trim().toLowerCase()
  const shown = all.filter((item) => item.jobTitle.toLowerCase().includes(term))
  return (
    <Floating
      // The search comes with the list, and the panel is placed by its size.
      key={others ? 'loaded' : 'loading'}
      anchor={anchor}
      place={(size) => underOrOver(anchor, size)}
      inside={[button]}
      returnFocus={() => button.current}
      onClose={onClose}
    >
      <FloatingInput
        width={MENU_WIDTH}
        maxHeight={320}
        search={
          all.length >= SEARCH_FROM ? (
            <FloatingInputSearch
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search jobs"
              aria-label="Search jobs"
            />
          ) : undefined
        }
        listProps={{ 'aria-label': 'Applications' }}
      >
        <FloatingInputSection title={others ? `Applied for ${all.length} jobs` : 'Applied for'}>
          {shown.map((item) => {
            const ticked = tickCurrent && item === current
            return (
              <ListItemDefault
                key={item.applicationId}
                icon={item.stage ? <StageAvatar kind={item.stage.kind} menu /> : undefined}
                iconSize={14}
                withIcon={item.stage !== null}
                mainText={item.jobTitle}
                subText={item.stage?.name}
                subTextAlignment="right"
                // Figma gives the two halves of a row the same width. Here the
                // stage takes only what it needs, as job titles are long.
                className="[&_[data-truncates]+span]:max-w-[45%] [&_[data-truncates]+span]:flex-none"
                selected={ticked}
                trailingVisual={ticked ? <DashboardIcon name="check-solid" size={12} /> : undefined}
                onClick={() => {
                  onClose()
                  if (!ticked) onPick(item)
                }}
              />
            )
          })}
          {shown.length === 0 ? (
            <ListItemDefault withIcon={false} mainText="No jobs found" disabled />
          ) : null}
          {others ? null : onRetry ? (
            <ListItemDefault
              withIcon={false}
              mainText="Couldn’t load the others. Try again"
              onClick={onRetry}
            />
          ) : (
            <ListItemDefault withIcon={false} mainText="Loading…" disabled />
          )}
        </FloatingInputSection>
      </FloatingInput>
    </Floating>
  )
}

/**
 * "+2" on the Candidates page: names the other jobs on hover, and opens a menu
 * of them all, as the row itself only opens the one it shows.
 */
function OtherApplicationsButton({
  row,
  onOpen,
}: {
  row: CandidateRow
  onOpen: (application: PersonApplication) => void
}): ReactElement {
  const ref = useRef<HTMLButtonElement>(null)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  // Asked for as the pointer or focus arrives, so the menu opens with them.
  const [wanted, setWanted] = useState(false)
  const others = useOtherApplications(row.jobId, row.applicationId, wanted)
  const count = row.otherApplications
  return (
    <>
      <OtherJobsTip jobs={row.otherJobs} off={anchor !== null}>
        <TextButton
          ref={ref}
          size="sm"
          wrapped
          underline="never"
          className="shrink-0"
          aria-haspopup="listbox"
          aria-expanded={anchor !== null}
          aria-label={`${count} other ${count === 1 ? 'application' : 'applications'} from ${row.name}`}
          onPointerEnter={() => setWanted(true)}
          onFocus={() => setWanted(true)}
          onClick={(event) => {
            setWanted(true)
            setAnchor(anchor ? null : toAnchor(event.currentTarget.getBoundingClientRect()))
          }}
        >
          +{count}
        </TextButton>
      </OtherJobsTip>
      {anchor ? (
        <ApplicationsMenu
          anchor={anchor}
          button={ref}
          current={{ ...row, jobTitle: row.jobTitle || 'Untitled job' }}
          others={others.data}
          onRetry={others.isError ? () => void others.refetch() : undefined}
          onPick={onOpen}
          onClose={() => setAnchor(null)}
        />
      ) : null}
    </>
  )
}

/**
 * In the profile of someone with other applications: the job this one is for,
 * and a menu to go to another. Nothing for anyone else, or while it isn't known.
 */
function ApplicationSwitcher({
  jobId,
  appId,
  jobTitle,
  stage,
  onOpen,
}: {
  jobId: string
  appId: string
  jobTitle: string
  stage: PersonApplication['stage']
  onOpen: (application: PersonApplication) => void
}): ReactElement | null {
  const ref = useRef<HTMLButtonElement>(null)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const { data: others } = useOtherApplications(jobId, appId)
  if (!others || others.length === 0) return null
  const title = jobTitle || 'Untitled job'
  return (
    <>
      <TextButton
        ref={ref}
        size="sm"
        wrapped
        underline="never"
        // Its words line up with the lines around it.
        className="-ml-[6px] max-w-full"
        iconLeft={<DashboardIcon name="rectangle-stack-solid" size={10} />}
        iconRight={<DashboardIcon name="chevron-down-solid" size={10} />}
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        onClick={(event) =>
          setAnchor(anchor ? null : toAnchor(event.currentTarget.getBoundingClientRect()))
        }
      >
        Applied for {title} +{others.length}
      </TextButton>
      {anchor ? (
        <ApplicationsMenu
          anchor={anchor}
          button={ref}
          current={{ applicationId: appId, jobId, jobTitle: title, stage }}
          tickCurrent
          others={others}
          onPick={onOpen}
          onClose={() => setAnchor(null)}
        />
      ) : null}
    </>
  )
}

export { ApplicationSwitcher, OtherApplicationsButton }
