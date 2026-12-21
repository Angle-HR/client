'use client'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Stepper } from '@/components/ui'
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
  const root =
    mode === 'edit-template'
      ? { label: 'Job Templates', href: '/dashboard/jobs?tab=templates' }
      : { label: 'Jobs', href: '/dashboard/jobs' }

  return (
    <header className="flex h-[44px] shrink-0 items-center justify-between border-b-[0.5px] border-border-transparent-medium">
      {/* Figma's StepperItem trail. Not in Figma: the other steps are links,
          so the trail moves around the flow as well as showing where you are;
          Figma 9270:377326 has the Publish step read as not yet reached while
          it is open. */}
      <Stepper
        aria-label="Job creation steps"
        endsWithChevron={mode === 'edit-template'}
        steps={[
          { label: root.label, href: root.href, completed: true },
          ...steps.map((step, index) => ({
            label: step,
            completed: index < currentIndex || (index === currentIndex && current !== 'Publish'),
            current: step === current,
            href:
              step === current
                ? undefined
                : jobId
                  ? `${STEP_PATHS[step]}?job=${toShortId(jobId)}`
                  : STEP_PATHS[step],
          })),
        ]}
      />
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
