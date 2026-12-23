'use client'

import { QuestionControl } from '@/components/careers/question-field'
import { SafeHtml } from '@/components/safe-html'
import { Button, getInitials } from '@/components/ui'
import { LabelWrapper } from '@/components/ui/input/label-wrapper'
import { LEGAL_TEXT } from '@/lib/careers/legal-text'

import type { FormQuestion } from '@/lib/jobs/application-form'
import type { PreviewJob } from '@/lib/jobs/application-preview'
import type { KeyboardEvent, ReactElement } from 'react'

/**
 * The phone card on the right of "Create Application Form", showing the job
 * and the form as a candidate sees it. Figma: 9270:375985 (the page),
 * 9270:378222 (both tabs in full), 9270:376424 (loading).
 *
 * The fields are display only: they are inert, so nothing takes focus or
 * input. The candidate-facing form is a separate section.
 */

type PreviewTab = 'overview' | 'application'

const TABS: ReadonlyArray<{ key: PreviewTab; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'application', label: 'Application' },
]

const SUMMARY_ROWS: ReadonlyArray<{
  label: string
  value: (job: PreviewJob) => string
}> = [
  { label: 'Location', value: (job) => job.location },
  { label: 'Employment type', value: (job) => job.employmentType },
  { label: 'Department', value: (job) => job.team },
]

/** The phone's edge. `data-fixed-type` keeps its text at Figma's size on wide screens. */
const PHONE =
  'flex h-[612px] w-[283px] flex-col overflow-hidden rounded-3xl-32 bg-bg-secondary shadow-[inset_0_0_0_0.73px_var(--color-border-transparent-light),0_0.5px_1px_rgb(0_0_0/0.08)]'

/**
 * Figma draws the phone's fields and buttons as our own components at 80%
 * (a 32px input is 25.6px), so they are drawn at full size and shrunk.
 */
const FORM_SCALE = '[zoom:0.8]'

interface ApplicationPreviewProps {
  /** The job's summary, or null while the job loads (Figma 9270:376424). */
  job: PreviewJob | null
  /** The questions as the builder has them now, in order. */
  questions: readonly FormQuestion[]
  tab: PreviewTab
  onTabChange: (tab: PreviewTab) => void
}

function ApplicationPreview({
  job,
  questions,
  tab,
  onTabChange,
}: ApplicationPreviewProps): ReactElement {
  // Loading: the card with only its notch pill, as drawn in 9270:376424.
  if (!job) {
    return (
      <div data-fixed-type className={PHONE}>
        <Notch />
      </div>
    )
  }

  const initial = getInitials(job.companyName, 1)

  return (
    // A fixed 612px phone (9270:375985); a long form scrolls inside it.
    <div data-fixed-type className={PHONE}>
      <Notch />
      <div className="flex min-h-0 flex-1 flex-col gap-[12px] overflow-y-auto overscroll-contain">
        {initial ? (
          <div className="flex items-center gap-[4px] px-[18px] py-[12px]">
            {/* The company logo is not in the API, so its first letter stands in for it. */}
            <span
              aria-hidden="true"
              className="flex size-[12px] shrink-0 items-center justify-center rounded-[3px] bg-bg-logo text-[7px] leading-none font-semibold text-text-logo"
            >
              {initial}
            </span>
            <span className="min-w-0 text-[12px] leading-[19.2px] font-medium text-trim-cap-lines [overflow-wrap:anywhere] text-text-primary">
              {job.companyName}
            </span>
          </div>
        ) : null}

        {/* Figma's Overview (9270:378261) goes from the company straight to the tabs. */}
        {tab === 'application' ? (
          <div className="flex flex-col">
            <h2 className="px-[18px] py-[12px] text-[14px] leading-[21px] font-semibold text-text-primary">
              <span className="block text-trim-cap-lines [overflow-wrap:anywhere]">
                {job.title}
              </span>
            </h2>
            <dl className="flex flex-col gap-[12px] px-[18px] py-[12px]">
              {SUMMARY_ROWS.map((row) => (
                <div
                  key={row.label}
                  className="flex flex-col gap-[10px] py-[6px] shadow-[inset_0_-0.5px_0_var(--color-border-transparent-light)]"
                >
                  <dt className="text-[9px] font-medium text-trim-cap text-text-tertiary">
                    {row.label}
                  </dt>
                  <dd className="min-h-[9px] text-[12px] leading-[19.2px] font-medium text-trim-cap-lines [overflow-wrap:anywhere] text-text-primary">
                    {row.value(job)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}

        <PhoneTabs tab={tab} onTabChange={onTabChange} />

        <div inert className="px-[14.4px] py-[9.6px]">
          {tab === 'overview' ? (
            <OverviewTab job={job} />
          ) : (
            <ApplicationTab questions={questions} />
          )}
        </div>
      </div>
    </div>
  )
}

/** The status bar with the notch pill. Figma: 9270:378225. */
function Notch(): ReactElement {
  return (
    <div className="flex h-[34px] shrink-0 justify-center pt-[12px]">
      <span aria-hidden="true" className="h-[10.8px] w-[78.6px] rounded-full bg-bg-primary" />
    </div>
  )
}

/** Overview and Application, half the phone each. Figma: 9270:378245, 9270:378269. */
function PhoneTabs({
  tab,
  onTabChange,
}: Pick<ApplicationPreviewProps, 'tab' | 'onTabChange'>): ReactElement {
  // Two tabs, so either arrow goes to the other one.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const next = tab === 'overview' ? 'application' : 'overview'
    onTabChange(next)
    event.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus()
  }
  return (
    <div
      role="tablist"
      aria-label="Job preview"
      onKeyDown={onKeyDown}
      className="flex shrink-0 px-[18px] py-[10px]"
    >
      {TABS.map(({ key, label }) => {
        const selected = key === tab
        return (
          <button
            key={key}
            type="button"
            role="tab"
            data-tab={key}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onTabChange(key)}
            className={`flex h-[27px] flex-1 items-center justify-center text-[10px] leading-[16px] font-semibold ${
              selected
                ? 'text-text-secondary shadow-[inset_0_-1px_0_var(--color-border-btn-blue-sec-hover)]'
                : 'text-text-tertiary shadow-[inset_0_-0.5px_0_var(--color-border-transparent-medium)]'
            }`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

/** The questions, Submit and the legal text. Figma: 9270:378250. */
function ApplicationTab({ questions }: { questions: readonly FormQuestion[] }): ReactElement {
  return (
    <div className={`flex flex-col gap-[12px] ${FORM_SCALE}`}>
      {questions.map((question) => (
        <PreviewField key={question.key} question={question} />
      ))}
      <div className="flex flex-col gap-[20px] py-[25px]">
        <Button type="button" variant="primary" accent="blue" size="md" className="w-full">
          SUBMIT APPLICATION
        </Button>
        <p className="text-body-xs leading-19_2 text-trim-cap-lines text-text-tertiary">
          {LEGAL_TEXT}
        </p>
      </div>
    </div>
  )
}

/** The job description and the Apply button. Figma: 9270:378274. */
function OverviewTab({ job }: { job: PreviewJob }): ReactElement {
  return (
    <div className="flex flex-col gap-[9.6px]">
      <div className="flex flex-col gap-[14px] text-text-input-filled">
        <h3 className="text-[13.39px] leading-[16.56px] font-semibold">About the job</h3>
        <SafeHtml
          className="text-[9.36px] leading-[14.04px] [overflow-wrap:anywhere] [&_:is(b,strong,h1,h2,h3,h4)]:text-[10.08px] [&_:is(b,strong,h1,h2,h3,h4)]:leading-[15.12px] [&_:is(b,strong,h1,h2,h3,h4)]:font-semibold [&_:is(p,ul,ol,h1,h2,h3,h4)+*]:mt-[14.04px] [&_ol]:list-decimal [&_ol]:pl-[14px] [&_ul]:list-disc [&_ul]:pl-[14px]"
          html={job.descriptionHtml}
        />
      </div>
      <div className={`py-[25px] ${FORM_SCALE}`}>
        <Button type="button" variant="primary" accent="blue" size="md" className="w-full">
          Apply for the Job
        </Button>
      </div>
    </div>
  )
}

/** One question: Figma's label for live forms, then the input for its type. */
function PreviewField({ question }: { question: FormQuestion }): ReactElement {
  return (
    <div
      className={`flex flex-col ${question.type === 'autofill_resume' ? 'gap-[8px]' : 'gap-[6px]'}`}
    >
      <LabelWrapper
        prod
        label={question.label}
        required={question.required}
        subtext={question.description || undefined}
      />
      <QuestionControl question={question} surface="card" placeholder="Description" />
    </div>
  )
}

export { ApplicationPreview }
export type { ApplicationPreviewProps, PreviewTab }
