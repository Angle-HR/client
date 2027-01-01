'use client'

import { Fragment, useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { formatPostedDate } from '@/components/jobs/job-status'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Avatar, AvatarStack, Button, Chip, Stepper, TextButton } from '@/components/ui'
import { Divider } from '@/components/ui/notification'
import { Skeleton } from '@/components/ui/skeleton'
import { HoverTooltip } from '@/components/ui/tooltip'
import { listNames, shortNames } from '@/lib/jobs/people'

import { PersonCard } from './person-card'
import { ReviewersPicker, type ReviewerOption } from './reviewers-picker'

import type { PersonColour } from '@/lib/jobs/types'

/** A person named in the header, with the tint their initials avatar wears. */
interface HeaderPerson {
  name: string
  colour: PersonColour
  avatarUrl?: string
  /** For the creator's hover card. */
  email?: string
  team?: string
  timezone?: string
}

interface CandidatesTopBarProps {
  title: string
  /** Every applicant of the job, across all stages. */
  total: number
  /**
   * The jobs page to go back to, when the page was opened from there. The
   * first item then reads "Jobs" and is a link back (not in Figma, which only
   * has the plain "Candidates"; the user's call, 20 Dec).
   */
  backHref?: string | null
  /** What that link reads: the page it goes back to. */
  backLabel?: string
}

/** The top bar: "Candidates › Marketing Specialist (32)" and the add action, which has no flow yet. */
function CandidatesTopBar({
  title,
  total,
  backHref,
  backLabel = 'Jobs',
}: CandidatesTopBarProps): ReactElement {
  return (
    <header className="flex h-[44px] shrink-0 items-center justify-between gap-[10px] border-b-[0.5px] border-border-transparent-medium pr-[10px]">
      {/* Figma's StepperItem trail, as in the job creation flow (10670:729527). */}
      <Stepper
        aria-label="Breadcrumb"
        currentAs="page"
        steps={[
          backHref
            ? { label: backLabel, href: backHref, completed: true }
            : { label: 'Candidates', completed: true },
          { label: `${title} (${total})`, completed: true, current: true },
        ]}
      />
      <Button
        variant="secondary"
        accent="default"
        size="sm"
        iconPrefix={<DashboardIcon name="plus-solid" size={14} />}
      >
        Add Candidates
      </Button>
    </header>
  )
}

interface JobHeaderProps {
  /** The job is still loading: lines of the header's own heights hold its place. */
  loading?: boolean
  title: string
  /** ["DS-001", "Design Team", "Remote", "United States"], without the empty parts. */
  details: string[]
  creator: HeaderPerson | null
  reviewers: HeaderPerson[]
  /** ISO date (yyyy-mm-dd), or empty before the job is published. */
  publishedOn: string
  /**
   * Makes the reviewers chip open a picker. Without it the chip is plain text,
   * for people who can't change the job's team.
   */
  reviewerPicker?: {
    people: ReviewerOption[]
    selectedIds: string[]
    onChange: (ids: string[]) => void
  }
}

/** A round 14px face, as Figma's header chips draw people. */
function HeaderAvatar({ person }: { person: HeaderPerson }): ReactElement {
  return <PersonAvatar person={person} circular />
}

/**
 * The job's title, its details, who made it and reviews it, and when it went
 * live. Figma: the candidates page header, 10670:729414 (title 20px above a
 * 12px-gap group; "Label:" 2px from its chip; items 10px apart).
 */
function JobHeader({
  title,
  details,
  creator,
  reviewers,
  publishedOn,
  reviewerPicker,
  loading = false,
}: JobHeaderProps): ReactElement {
  if (loading) {
    // The title (cap height of 16px text), then the details and people rows
    // (20px each), so the banner and stage bar under it don't jump 62px when
    // the job arrives (fix-layout-shift, 29 Dec).
    return (
      <div aria-busy="true" className="flex flex-col gap-[20px]">
        <Skeleton className="h-[11.5px] w-[220px]" />
        <div className="flex flex-col gap-[10px]">
          <div className="flex h-[20.5px] items-center">
            <Skeleton className="h-[10px] w-[240px] max-w-full" />
          </div>
          {/* On a phone the people row wraps to two lines, 8px apart. */}
          <div className="flex h-[20px] flex-col justify-center gap-[18px] max-sm:h-[48px]">
            <Skeleton className="h-[10px] w-[320px] max-w-full max-sm:w-[200px]" />
            <Skeleton className="hidden h-[10px] w-[160px] max-sm:block" />
          </div>
        </div>
      </div>
    )
  }
  const label =
    'text-body-s leading-19_5 font-regular-450 text-trim-cap whitespace-nowrap text-text-secondary'
  // Two names at most; everyone is in the picker and the chip's accessible name.
  const reviewersLabel = shortNames(reviewers.map((person) => person.name))
  const reviewersFullLabel = listNames(reviewers.map((person) => person.name))
  const reviewersIcon =
    reviewers.length === 0 ? (
      // Nobody on the team yet: the chip reads "Add people" with Figma's add
      // tile (Avatar Icon, Blue, with a plus, as Managed by and Assigned have),
      // round like the header's faces. Not in Figma, which has no empty team.
      reviewerPicker ? (
        <Avatar
          size={14}
          circular
          type="icon"
          colour="blue"
          icon={<DashboardIcon name="plus-solid" size={10} />}
          aria-hidden="true"
        />
      ) : undefined
    ) : reviewers.length === 1 && reviewers[0] ? (
      <HeaderAvatar person={reviewers[0]} />
    ) : (
      <AvatarStack size={14} maxVisible={3}>
        {reviewers.map((person) => (
          <HeaderAvatar key={person.name} person={person} />
        ))}
      </AvatarStack>
    )
  return (
    <div className="flex flex-col gap-[20px]">
      <h1 className="text-body-xl leading-24 font-semibold text-trim-cap text-text-primary">
        {title}
      </h1>
      {/* Figma 12542:399432: details, then 10px, then the people row. */}
      <div className="flex flex-col gap-[10px]">
        {details.length > 0 ? (
          // Figma 12542:399434: one text, dots in the same grey. Not in Figma:
          // when the line is too long it wraps between details (each keeps
          // its dot) instead of running off the card.
          <p className="py-[5.5px] text-body-s leading-19_5 font-regular-450 text-trim-cap-lines text-text-secondary">
            {details.map((part, index) => (
              <Fragment key={`${index}:${part}`}>
                {index > 0 ? ' ' : null}
                <span className="whitespace-nowrap">
                  {part}
                  {index < details.length - 1 ? ' ⋅' : null}
                </span>
              </Fragment>
            ))}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-[10px] gap-y-[8px]">
          {/* Not in Figma: a chip too long for the row ends in "…" inside its
              own padding and rounded end, after the label, rather than running
              past the card's edge. Figma's names all fit. */}
          {creator ? (
            <p className="flex min-w-0 items-center gap-[2px]">
              <span className={label}>Created by:</span>
              <PersonCard person={creator}>
                {/* Figma 12542:399417: the default grey chip, as Team uses. */}
                <Chip label={creator.name} icon={<HeaderAvatar person={creator} />} />
              </PersonCard>
            </p>
          ) : null}
          {creator && (reviewers.length > 0 || reviewerPicker) ? (
            // Figma: the 1px Divider stood upright, 14px tall in a 20px row.
            <span className="flex h-[20px] py-[3px]">
              <Divider orientation="vertical" />
            </span>
          ) : null}
          {reviewers.length > 0 || reviewerPicker ? (
            <div className="flex min-w-0 items-center gap-[2px]">
              <span className={label}>Team:</span>
              {/* The chip is never wider than its container, so it gets one
                  of its own: what the row has left after the label. */}
              <span className="flex min-w-0">
                {reviewerPicker ? (
                  <ReviewersPicker
                    {...reviewerPicker}
                    // Not in Figma: with nobody picked, the chip still opens the list.
                    label={reviewersLabel || 'Add people'}
                    fullLabel={reviewersFullLabel || 'none'}
                    icon={reviewersIcon}
                  />
                ) : (
                  <Chip
                    label={reviewersLabel}
                    icon={reviewersIcon}
                    aria-label={`Team: ${reviewersFullLabel}`}
                  />
                )}
              </span>
            </div>
          ) : null}
          {publishedOn ? (
            // The date alone in the row; hovering shows the full "Published …"
            // in our Tooltip: above it, or under it when the page is scrolled
            // so that there's no room above.
            <HoverTooltip label={`Published ${formatPostedDate(publishedOn)}`}>
              <Chip
                fill="transparent"
                // Not in Figma (the user's call, 19 Dec): Figma's transparent
                // chip has no hover; this one greys like Default at rest.
                className="hover:bg-bg-transparent-light hover:ease-figma-in"
                label={formatPostedDate(publishedOn)}
                aria-label={`Published ${formatPostedDate(publishedOn)}`}
                icon={
                  <span className="inline-flex size-[14px] items-center justify-center text-text-tertiary">
                    <DashboardIcon name="calendar-days-solid" size={12} />
                  </span>
                }
              />
            </HoverTooltip>
          ) : null}
        </div>
      </div>
    </div>
  )
}

/**
 * The workflow promotion under the header. Its two buttons lead nowhere until
 * Workflow is designed, so they are drawn and inert; the x hides it for this
 * visit (Figma has the button but no close behaviour). Figma: 12530:381582,
 * 14px below the people row on top of the section's 20px gap. 671px wide as
 * in Figma; it grows only if the text and buttons need more, so the text never
 * runs under the buttons.
 *
 * Not in Figma: in dark mode the banner has no fill, only its outline. Figma's
 * gradient is two fixed light blues (color/blue/13 → 14) with no dark values,
 * which left the white title unreadable on it.
 */
function WorkflowBanner(): ReactElement | null {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null
  return (
    // The full width the banner may take, so the buttons can stack by it
    // (a container query on the banner itself would stop it hugging its text).
    <div className="@container mt-[14px]">
      <div className="relative flex w-fit max-w-full min-w-[min(671px,100%)] flex-wrap items-center gap-[12px] overflow-clip rounded-sm-8 border-[0.5px] border-border-transparent-light bg-linear-to-l from-blue-13 to-blue-14 px-[16px] py-[12px] dark:bg-none">
        {/* Not in Figma: on a narrow screen the buttons drop below the text
            first, then the text wraps, rather than being cut off. It starts as
            wide as its one line (flex-auto) so the buttons wrap before it does. */}
        <div className="flex min-w-0 flex-auto flex-col gap-[12px] py-[6px]">
          <p className="text-body-m leading-21 font-medium text-trim-cap-lines text-text-primary">
            Automate Applicant review with Workflow
          </p>
          <p className="text-body-xs leading-19_2 text-trim-cap-lines text-text-secondary">
            Approve or Disqualified candidates and refine your hiring expectations
          </p>
        </div>
        {/* Not in Figma (the user's call, 19 Dec): under 360px the two buttons
            stack, each the banner's full width, instead of filling one row. */}
        <div className="flex shrink-0 items-end gap-[10px] self-stretch @max-[360px]:w-full @max-[360px]:flex-col @max-[360px]:items-stretch">
          <Button variant="secondary" accent="default" size="sm">
            Learn-more
          </Button>
          <Button variant="secondary" accent="blue" size="sm">
            Create Workflow
          </Button>
        </div>
        {/* Figma: Text button, Wrapped, Neutral, 12px, icon only (11px x-mark),
            absolutely positioned at the banner's outer top-right corner (0, 0; the
            0.5px border is inside). */}
        <TextButton
          className="absolute -top-[0.5px] -right-[0.5px]"
          size="sm"
          wrapped
          underline="never"
          iconLeft={<DashboardIcon name="x-mark-solid" size={11} />}
          iconLeftSize={11}
          aria-label="Dismiss"
          onClick={() => setDismissed(true)}
        />
      </div>
    </div>
  )
}

export { CandidatesTopBar, JobHeader, WorkflowBanner }
export type { HeaderPerson, JobHeaderProps }
