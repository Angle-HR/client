'use client'

import { useId, useRef, useState, type ReactElement } from 'react'

import { CandidateApplicationForm } from '@/components/careers/candidate-application-form'
import { CompanyMark } from '@/components/careers/company-mark'
import { JobTabs, type JobTab } from '@/components/careers/job-tabs'
import { PoweredBy } from '@/components/careers/powered-by'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { PublicQuery } from '@/components/public-query'
import { SafeHtml } from '@/components/safe-html'
import { FlowButton, Tag, TextButton } from '@/components/ui'
import { JOB_MISSING, NOT_TAKING_APPLICATIONS, takesApplications } from '@/lib/careers/application'
import { descriptionHtml } from '@/lib/careers/description'
import { usePublicJob } from '@/lib/queries'

import type { CareersCompany, CareersJob } from '@/lib/careers/types'

interface PublicJobPageProps {
  /** The company's careers page; empty when the job was reached by its share link alone. */
  slug: string
  jobId: string
}

/**
 * One public job: the company, the job's meta and its tabs. "Apply for the
 * role" opens the application form tab. Figma: 9346:561642 (job description),
 * 9346:561694 (application form tab), 9346:561739 (application received).
 *
 * Figma narrows the details from 250 to 232px and moves the tabs 8px out on the
 * form's tab. Both keep the description's sizes here, so nothing jumps between tabs.
 */
function PublicJobPage({ slug, jobId }: PublicJobPageProps): ReactElement {
  const query = usePublicJob(slug, jobId)
  return (
    <PublicQuery
      query={query}
      noun="job"
      missing={JOB_MISSING}
      className="mx-auto w-full max-w-[800px] px-[16px] py-[32px]"
    >
      {(data) => <JobPageView slug={slug} company={data.company} job={data.job} />}
    </PublicQuery>
  )
}

interface JobPageViewProps {
  slug: string
  company: CareersCompany
  job: CareersJob
  /**
   * The job creation flow's Preview (Figma 11913:426209): a yellow "Preview"
   * tag takes the back link's place, and the application form can't be sent.
   */
  preview?: boolean
}

/**
 * Sections 44px apart, and each one's heading and paragraphs 16px apart,
 * measured between the capitals and the baselines as Figma's trimmed text is.
 * A heading further down a section has 36px above it (16px and 20px more).
 *
 * Not Figma's text settings (26.5px lines, 0.2px letter spacing, 24px between
 * paragraphs): the designer asked for the tighter reading text of Ashby's job
 * pages instead (2026-12-29), lines 1.5 times the size and no added spacing.
 */
const DESCRIPTION =
  'flex flex-col gap-[44px] text-[14px] leading-[21px] text-text-primary [overflow-wrap:anywhere] ' +
  '[&_section]:flex [&_section]:flex-col [&_section]:gap-[16px] [&_section>*]:text-trim-cap-lines ' +
  '[&_:is(h1,h2,h3,h4)]:font-semibold [&_strong]:font-semibold ' +
  '[&_section>:is(h1,h2,h3,h4):not(:first-child)]:mt-[20px] ' +
  // Lists as Ashby's job pages set them: indented 2.5em, items 8px apart (10px wide).
  '[&_ol]:list-decimal [&_ol]:ps-[2.5em] [&_ul]:list-disc [&_ul]:ps-[2.5em] [&_li+li]:mt-[8px] ' +
  // Wide screens, see JobPageView.
  'min-[100rem]:gap-[56px] min-[100rem]:text-[16px] min-[100rem]:leading-[24px] min-[100rem]:[&_section]:gap-[18px] min-[100rem]:[&_li+li]:mt-[10px]'

/**
 * The public job page itself, drawn from data already loaded.
 *
 * Not in Figma, which draws it at 1280px only: from 1600px, where the
 * dashboard's text grows too, the page is 1040px wide instead of 832 and its
 * text a step bigger. The description is 16px on lines of about 75 letters.
 * `data-wide-type` grows the form's own text with it (globals.css).
 * Written as 100rem (1600px), so Tailwind puts it after md and it wins.
 */
function JobPageView({ slug, company, job, preview = false }: JobPageViewProps): ReactElement {
  const [tab, setTab] = useState<JobTab>('description')
  const tabsTopRef = useRef<HTMLDivElement>(null)

  // From the foot of a long description the form would open far down the page:
  // bring the tabs back into view with it.
  function applyFromFoot() {
    setTab('application')
    const tabs = tabsTopRef.current
    if (tabs && tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({ block: 'start' })
  }
  const tabsId = useId()
  const open = takesApplications(job)
  // Not in Figma, which only draws open jobs.
  const closed = <p className="text-[14px] text-text-secondary">{NOT_TAKING_APPLICATIONS}</p>
  // The Location row is left out when the job has none, as the design has no value for it.
  const meta = [
    { label: 'Location', value: job.location },
    { label: 'Workplace type', value: job.workplace },
    { label: 'Employment type', value: job.employmentType },
    { label: 'Team', value: job.team },
    // Not in the design's meta column; the API returns them, so they follow in the same style.
    { label: 'Pay', value: job.pay },
    // Left off the Application form tab (the user's call, 29 Dec).
    { label: 'Seniority', value: tab === 'application' ? undefined : job.seniority },
    { label: 'Experience', value: tab === 'application' ? undefined : job.experience },
    { label: 'Skills', value: job.skills?.join(', ') },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value))

  return (
    <div
      data-wide-type=""
      className="mx-auto flex min-h-dvh w-full max-w-[832px] flex-col px-[16px] pt-[17.5px] pb-[53px] min-[100rem]:max-w-[1040px]"
    >
      <div className="flex flex-col gap-[64px]">
        <header className="flex items-center gap-[4px] py-[12px]">
          <CompanyMark name={company.name} logo={company.logo} size={20} />
          <span className="min-w-0 text-[15.9px] leading-[24px] font-semibold text-trim-cap-lines [overflow-wrap:anywhere] text-text-primary min-[100rem]:text-[17px]">
            {company.name}
          </span>
        </header>

        <div className="flex flex-col gap-[44px]">
          <div className="flex flex-col items-start gap-[28px] py-[12px]">
            {preview ? (
              <Tag label="Preview" color="yellow" size="lg" />
            ) : slug ? (
              <TextButton
                href={`/company/${slug}`}
                size="sm"
                underline="never"
                wrapped
                iconLeft={<DashboardIcon name="arrow-left-solid" size={10} />}
              >
                View all Jobs
              </TextButton>
            ) : null}
            <h1 className="max-w-full px-[8px] text-[25.3px] leading-[39.7px] font-medium text-trim-cap-lines [overflow-wrap:anywhere] text-text-primary min-[100rem]:text-[30px] min-[100rem]:leading-[44px]">
              {job.title}
            </h1>
          </div>

          <div className="flex flex-col gap-[32px] md:flex-row md:gap-[64px] min-[100rem]:gap-[80px]">
            <aside className="flex flex-col gap-[18px] px-[8px] py-[12px] md:w-[250px] md:shrink-0 min-[100rem]:w-[290px]">
              <dl className="flex flex-col gap-[18px]">
                {meta.map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-col gap-[16px] py-[12px] shadow-[inset_0_-0.5px_0_0_var(--color-border-transparent-light)]"
                  >
                    <dt className="text-[12px] font-medium text-trim-cap text-text-tertiary min-[100rem]:text-[13px]">
                      {row.label}
                    </dt>
                    <dd className="text-[13.8px] leading-[21px] font-semibold text-trim-cap-lines [overflow-wrap:anywhere] text-text-secondary min-[100rem]:text-[15px] min-[100rem]:leading-[23px]">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
              {/* Only the description tab offers it (9346:561642); the form tabs do not draw it. */}
              <div hidden={tab !== 'description'} className="py-[24px]">
                {open ? (
                  // Figma: the 25px Flow Button, drawn 32px high.
                  <FlowButton
                    type="button"
                    variant="primary"
                    size="xs"
                    className="h-[32px]! w-full min-[100rem]:h-[36px]!"
                    onClick={() => setTab('application')}
                  >
                    Apply for the role
                  </FlowButton>
                ) : (
                  closed
                )}
              </div>
            </aside>

            <div ref={tabsTopRef} className="flex min-w-0 flex-1 flex-col gap-[18px]">
              <JobTabs idPrefix={tabsId} value={tab} onValueChange={setTab} />

              {/* The description is kept mounted so a half-filled application survives a tab switch. */}
              <div
                role="tabpanel"
                id={`${tabsId}-description-panel`}
                aria-labelledby={`${tabsId}-description`}
                hidden={tab !== 'description'}
                className="px-[8px] py-[16px] md:px-[18px]"
              >
                <SafeHtml
                  className={DESCRIPTION}
                  html={job.descriptionHtml}
                  clean={descriptionHtml}
                />
                {/* Not in Figma (the user's call, 29 Dec): a second way in once the
                    description has been read, as Ashby's job pages have. */}
                {open ? (
                  <FlowButton
                    type="button"
                    variant="primary"
                    size="md"
                    className="mt-[44px] w-full min-[100rem]:mt-[56px]"
                    onClick={applyFromFoot}
                  >
                    Apply for the role
                  </FlowButton>
                ) : null}
              </div>
              <div
                role="tabpanel"
                id={`${tabsId}-application-panel`}
                aria-labelledby={`${tabsId}-application`}
                hidden={tab !== 'application'}
              >
                {open ? (
                  <CandidateApplicationForm
                    companyName={company.name}
                    job={job}
                    preview={preview}
                  />
                ) : (
                  <div className="px-[8px] py-[16px] md:px-[18px]">{closed}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      {tab === 'application' ? (
        // At the foot of the window when the page is short, as the received state has it.
        <footer className="mt-auto flex justify-center pt-[82px]">
          <PoweredBy />
        </footer>
      ) : null}
    </div>
  )
}

export { JobPageView, PublicJobPage }
export type { JobPageViewProps, PublicJobPageProps }
