'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button } from '@/components/ui'
import { openJobPreview } from '@/lib/jobs/job-preview'
import { toShortId } from '@/lib/short-id'

import type { ReactNode } from 'react'

/**
 * The top bar of the job creation flow: the step trail on the left, Save as
 * draft and Preview on the right. Figma: main-top-container in 8973:613907.
 *
 * The other steps in the trail are links (not in Figma), carrying the job once it is saved.
 */

const STEPS = ['Job details', 'Application form', 'Permissions', 'Publish'] as const

type JobFlowStep = (typeof STEPS)[number]

/** Where each step lives; every one takes the job as `?job=<short id>`. */
const STEP_PATHS: Record<JobFlowStep, string> = {
  'Job details': '/dashboard/jobs/new',
  'Application form': '/dashboard/jobs/new/application',
  Permissions: '/dashboard/jobs/new/permissions',
  Publish: '/dashboard/jobs/new/publish',
}

interface JobFlowHeaderProps {
  current: JobFlowStep
  /**
   * `create` is a new job; `edit-job` is an existing one, where the draft
   * button becomes "Save Changes"; `edit-template` drops the later steps and
   * starts the trail at Job Templates.
   */
  mode: 'create' | 'edit-job' | 'edit-template'
  /** Left unset on steps whose save has no API yet; the button then does nothing. */
  onSave?: () => void
  /** Greys the save button while a save is in flight. */
  saveDisabled?: boolean
  /**
   * Opens the job's careers page preview (Figma 11913:426209). The step hands
   * over its unsaved edits; left unset, the button opens the saved job's preview.
   */
  onPreview?: () => void
  /** The job's team, drawn left of the buttons on the Publish step. Figma: 9270:377327. */
  avatars?: ReactNode
  /**
   * The saved job this flow is working on. Every other step in the trail is a
   * link; once there is a job, the link opens that step for the same job.
   * Before the first save the steps open on their own, as each page does
   * without a job.
   */
  jobId?: string | null
}

const stepText = 'text-body-xs leading-19_2'

function JobFlowHeader({
  current,
  mode,
  onSave,
  saveDisabled,
  onPreview,
  avatars,
  jobId,
}: JobFlowHeaderProps) {
  const steps = mode === 'edit-template' ? STEPS.slice(0, 1) : STEPS
  const currentIndex = steps.indexOf(current)
  const trailRef = useRef<HTMLElement>(null)

  // Keep the open step in view when the trail is cut off.
  useEffect(() => {
    const trail = trailRef.current
    if (!trail) return
    // Fade only while more of the trail is hidden to the right.
    const fade = () =>
      trail.toggleAttribute(
        'data-overflow',
        trail.scrollLeft + trail.clientWidth < trail.scrollWidth - 1,
      )
    const update = () => {
      const open = trail.querySelector<HTMLElement>('[aria-current="step"]')
      if (open && trail.scrollWidth > trail.clientWidth + 1) {
        const end = open.offsetLeft + open.offsetWidth + 24
        if (end > trail.scrollLeft + trail.clientWidth) trail.scrollLeft = end - trail.clientWidth
      }
      fade()
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(trail)
    trail.addEventListener('scroll', fade, { passive: true })
    return () => {
      observer.disconnect()
      trail.removeEventListener('scroll', fade)
    }
  }, [current])
  const root =
    mode === 'edit-template'
      ? { label: 'Job Templates', href: '/dashboard/jobs?tab=templates' }
      : { label: 'Jobs', href: '/dashboard/jobs' }

  return (
    <header className="flex h-[44px] shrink-0 items-center justify-between border-b-[0.5px] border-border-transparent-medium">
      {/* Not in Figma, which is drawn at 1280px: when the trail and the
          buttons don't fit, the trail scrolls sideways (no bar) and fades at
          its right edge, rather than wrapping steps onto two lines. */}
      <nav
        ref={trailRef}
        aria-label="Job creation steps"
        className="relative flex min-w-0 items-center overflow-x-auto pl-[18px] whitespace-nowrap [scrollbar-width:none] data-overflow:mask-[linear-gradient(to_right,black_calc(100%-24px),transparent)] [&::-webkit-scrollbar]:hidden"
      >
        <ol className="flex items-center">
          <li className="flex items-center">
            <Link href={root.href} className={`${stepText} text-text-primary`}>
              {root.label}
            </Link>
          </li>
          {steps.map((step, index) => {
            // Figma 9270:377326: the Publish step reads as not yet reached while it is open.
            const reached =
              index < currentIndex || (index === currentIndex && current !== 'Publish')
            // Not in Figma: the other steps are links, so the trail moves
            // around the flow as well as showing where you are.
            const href =
              step === current
                ? undefined
                : jobId
                  ? `${STEP_PATHS[step]}?job=${toShortId(jobId)}`
                  : STEP_PATHS[step]
            return (
              <li
                key={step}
                aria-current={step === current ? 'step' : undefined}
                className={`flex items-center ${stepText} ${reached ? 'text-text-primary' : 'text-text-tertiary'}`}
              >
                {/* The separator belongs to the step it leads into: a 21px
                    slot, then the step's own 10px lead-in. */}
                <span
                  aria-hidden="true"
                  className={`flex w-[21px] justify-center ${reached ? 'text-text-secondary' : 'text-text-tertiary'}`}
                >
                  ›
                </span>
                {href ? (
                  <Link
                    href={href}
                    className="ml-[10px] transition-colors duration-100 hover:text-text-primary"
                  >
                    {step}
                  </Link>
                ) : (
                  <span className="pl-[10px]">{step}</span>
                )}
              </li>
            )
          })}
          {/* The template trail ends on a separator in the design, with no
              step after it. */}
          {mode === 'edit-template' ? (
            <li aria-hidden="true" className={`flex items-center ${stepText} text-text-secondary`}>
              <span className="flex w-[21px] justify-center">›</span>
            </li>
          ) : null}
        </ol>
      </nav>
      <div className="flex shrink-0 items-center gap-[10px] p-[10px]">
        {avatars}
        <Button
          variant="primary"
          accent="default"
          size="sm"
          disabled={saveDisabled}
          onClick={onSave}
        >
          {mode === 'create' ? 'Save as draft' : 'Save Changes'}
        </Button>
        <Button
          variant="primary"
          accent="default"
          size="sm"
          onClick={onPreview ?? (() => openJobPreview(jobId ?? null, {}))}
          iconSuffix={<DashboardIcon name="play-circle-semi" size={14} />}
        >
          Preview
        </Button>
      </div>
    </header>
  )
}

export { JobFlowHeader }
export type { JobFlowStep }
