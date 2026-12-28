'use client'

import { useState } from 'react'

import { ErrorScreenArt, WelcomeWatermark } from '@/components/dashboard/empty-state-art'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { SupportDialog } from '@/components/dashboard/support-dialog'
import { Button, TextButton } from '@/components/ui'
import { Skeleton } from '@/components/ui/skeleton'

import type { VerificationState } from '@/lib/organization/verification'

/**
 * The states the dashboard shows before it has anything to list.
 *
 * Copy, type and spacing are taken from the Figma frames — the welcome state
 * (7725:262577) and the failure states (4122:17041) do not share a type ramp,
 * so they are written out separately rather than folded into one layout.
 */

interface WelcomeEmptyStateProps {
  verification: VerificationState
  /** Not in Figma: verification isn't known yet, so its sentence is two placeholder lines. */
  loading?: boolean
  /**
   * How many jobs the workspace has; unknown while they load. Figma only
   * draws a new workspace (7725:262577). With jobs already there, its "create
   * your first Job" would be wrong, so the sentence counts them and the
   * button opens them instead. Not in Figma (22 Dec).
   */
  jobCount?: number
  onCreateJob: () => void
}

const plural = (count: number) => `${count} ${count === 1 ? 'job' : 'jobs'}`

function WelcomeEmptyState({
  verification,
  loading = false,
  jobCount,
  onCreateJob,
}: WelcomeEmptyStateProps) {
  const hasJobs = jobCount !== undefined && jobCount > 0
  return (
    <div className="relative flex-1">
      <WelcomeWatermark />

      <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[32px] overflow-hidden rounded-lg-12 p-[12px]">
        <div className="flex w-[381px] flex-col items-center justify-center gap-[16px]">
          {/* <WelcomeBadge icon="shield-check" /> */}
          <p className="text-body-xl leading-24 font-semibold whitespace-nowrap text-text-primary">
            Welcome to Open HR
          </p>
          {loading ? (
            // Two lines of 19.5px, as the sentence it stands in for.
            <div
              aria-busy="true"
              className="flex w-full flex-col items-center gap-[7.5px] py-[3.5px]"
            >
              <Skeleton className="h-[12px] w-[300px]" />
              <Skeleton className="h-[12px] w-[220px]" />
            </div>
          ) : (
            <p className="w-full text-center text-body-s leading-19_5 text-text-secondary">
              {verification !== 'verified' ? (
                <>
                  {/* Only while it is being reviewed; the sidebar says what a failed one needs. */}
                  {verification === 'pending' ? (
                    <>
                      We’re reviewing your account and will follow up shortly.
                      <br />
                    </>
                  ) : null}
                  {hasJobs
                    ? `In the meantime, you can manage your ${plural(jobCount)}.`
                    : 'In the meantime, you can create and manage Jobs.'}
                </>
              ) : hasJobs ? (
                <>
                  Your HR workspace is ready.
                  <br />
                  You have {plural(jobCount)} so far.
                </>
              ) : (
                <>
                  Your HR workspace is ready. You can start
                  <br />
                  by creating your first Job.
                </>
              )}
            </p>
          )}
        </div>

        <Button
          variant="primary"
          accent="blue"
          size="sm"
          iconSuffix={
            <DashboardIcon name={hasJobs ? 'arrow-right-solid' : 'menu-plus'} size={14} />
          }
          onClick={onCreateJob}
          // Kept in place but unseen until the count is known, so its words don't change under the pointer.
          className={loading ? 'invisible' : ''}
          aria-hidden={loading || undefined}
          tabIndex={loading ? -1 : undefined}
        >
          {hasJobs ? 'Go to jobs' : 'Create my first job'}
        </Button>
      </div>
    </div>
  )
}

/**
 * `connection` is the offline case; `unknown` is a dashboard that failed to load
 * for any other reason and is the only one that offers support.
 */
type DashboardErrorKind = 'connection' | 'unknown'

interface DashboardErrorStateProps {
  kind: DashboardErrorKind
  /** Re-runs whatever failed (refetch the query, reset the boundary). */
  onRetry?: () => void
}

function DashboardErrorState({ kind, onRetry }: DashboardErrorStateProps) {
  const [supportOpen, setSupportOpen] = useState(false)

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[32px]">
      <ErrorScreenArt />

      <div className="flex w-[212px] flex-col items-start gap-[16px] text-center">
        <p className="w-full text-body-m leading-21 font-semibold text-text-primary">
          {kind === 'connection' ? 'Connection issue' : 'Something went wrong'}
        </p>
        <p className="w-full text-body-xs leading-19_2 text-text-secondary">
          {kind === 'connection'
            ? 'Can’t load your dashboard. Check your connection, then try again.'
            : 'We’re having trouble loading this page. This is usually temporary, so try again.'}
        </p>
        {onRetry ? (
          <Button
            type="button"
            variant="secondary"
            accent="default"
            size="sm"
            className="w-full justify-center"
            onClick={onRetry}
          >
            Try again
          </Button>
        ) : null}
        {kind === 'unknown' ? (
          // Opens Figma's Support pop-up (6132:38843) here, so every page that
          // shows this state has it without passing a handler.
          <>
            <TextButton
              type="button"
              size="sm"
              bold
              // The design sets this in primary text, not the default link blue.
              className="w-full justify-center"
              aria-haspopup="dialog"
              onClick={() => setSupportOpen(true)}
            >
              Contact support.
            </TextButton>
            <SupportDialog open={supportOpen} onClose={() => setSupportOpen(false)} />
          </>
        ) : null}
      </div>
    </div>
  )
}

export { DashboardErrorState, WelcomeEmptyState }
export type { DashboardErrorKind }
