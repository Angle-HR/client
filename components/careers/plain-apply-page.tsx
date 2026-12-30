'use client'

import Link from 'next/link'
import { useMemo, type ReactElement } from 'react'

import { QuestionControl } from '@/components/careers/question-field'
import { useCandidateApplication } from '@/components/careers/use-candidate-application'
import { PublicQuery } from '@/components/public-query'
import { BannerSmall, HelperText } from '@/components/ui'
import {
  allCountries,
  JOB_MISSING,
  NOT_TAKING_APPLICATIONS,
  takesApplications,
} from '@/lib/careers/application'
import { usePublicJob } from '@/lib/queries'

import type { CareersJobPage } from '@/lib/careers/types'

/** A plain public application form built from the job's questions. The design comes later. */
function PlainApplyPage({ publicId }: { publicId: string }): ReactElement {
  const query = usePublicJob('j', publicId)
  return (
    <PublicQuery query={query} noun="job" missing={JOB_MISSING}>
      {(data) =>
        takesApplications(data.job) ? (
          <ApplyForm publicId={publicId} data={data} />
        ) : (
          <p role="status">{NOT_TAKING_APPLICATIONS}</p>
        )
      }
    </PublicQuery>
  )
}

function ApplyForm({ publicId, data }: { publicId: string; data: CareersJobPage }): ReactElement {
  const { job, company } = data
  const countries = useMemo(() => allCountries(), [])
  // The plain page keeps to plain fields, so autofill (which needs the full
  // form's button and notes) is offered on the main job page only.
  const questions = job.questions.filter((question) => question.type !== 'autofill_resume')
  const { declaration, declarationErrors, declare, ...form } = useCandidateApplication(job, {
    questions,
    asksCountry: true,
  })
  const jobHref = `/j/${encodeURIComponent(publicId)}`

  if (form.received) {
    return (
      <div role="status" className="flex flex-col gap-[12px] text-text-primary">
        <h1 className="text-[25px] leading-[1.3] font-medium">Thank you</h1>
        <p>Your application for {job.title} was received successfully.</p>
        <p className="text-text-secondary">We&apos;ll contact you if there are next steps.</p>
      </div>
    )
  }

  const privacyLink = job.privacyNoticeUrl ? (
    <a href={job.privacyNoticeUrl} target="_blank" rel="noopener noreferrer" className="underline">
      privacy notice
    </a>
  ) : (
    <span>privacy notice</span>
  )

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit}
      className="flex flex-col gap-[20px] text-text-primary"
    >
      <header className="flex flex-col gap-[4px]">
        <Link href={jobHref} className="w-fit text-body-s underline">
          Back to the job
        </Link>
        <h1 className="text-[25px] leading-[1.3] font-medium">Apply for {job.title}</h1>
        <p className="text-body-s text-text-secondary">{company.name}</p>
      </header>

      {questions.map((question) => {
        const { control, error } = form.fieldOf(question)
        return (
          <div
            key={question.key}
            data-question-key={question.key}
            className="flex flex-col gap-[6px]"
          >
            <label htmlFor={control.inputId} className="text-body-s font-medium">
              {question.label}
              {question.required ? (
                <span aria-hidden="true" className="ml-[4px] text-text-error">
                  *
                </span>
              ) : null}
            </label>
            {question.description ? (
              <span className="text-body-s text-text-secondary">{question.description}</span>
            ) : null}
            <QuestionControl {...control} />
            {error ? <HelperText state="error">{error}</HelperText> : null}
          </div>
        )
      })}

      <div className="flex flex-col gap-[6px]">
        <label htmlFor={`${form.idPrefix}-country`} className="text-body-s font-medium">
          Country you live in
          <span aria-hidden="true" className="ml-[4px] text-text-error">
            *
          </span>
        </label>
        <select
          id={`${form.idPrefix}-country`}
          value={declaration.country}
          aria-invalid={Boolean(declarationErrors.country)}
          onChange={(event) => declare({ country: event.target.value })}
          className="h-[40px] rounded-[10px] border border-border-transparent-light bg-transparent px-[8px] text-body-s text-text-primary"
        >
          <option value="">Select a country</option>
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </select>
        {declarationErrors.country ? (
          <HelperText state="error">{declarationErrors.country}</HelperText>
        ) : null}
      </div>

      <div className="flex flex-col gap-[6px]">
        <label className="flex items-start gap-[8px] text-body-s">
          <input
            type="checkbox"
            checked={declaration.privacyAcknowledged}
            aria-invalid={Boolean(declarationErrors.privacyAcknowledged)}
            onChange={(event) => declare({ privacyAcknowledged: event.target.checked })}
            className="mt-[3px]"
          />
          <span>I have read the {privacyLink} and understand how my data is used. *</span>
        </label>
        {declarationErrors.privacyAcknowledged ? (
          <HelperText state="error">{declarationErrors.privacyAcknowledged}</HelperText>
        ) : null}
      </div>

      {job.consentRequired ? (
        <div className="flex flex-col gap-[6px]">
          <label className="flex items-start gap-[8px] text-body-s">
            <input
              type="checkbox"
              checked={declaration.consent}
              aria-invalid={Boolean(declarationErrors.consent)}
              onChange={(event) => declare({ consent: event.target.checked })}
              className="mt-[3px]"
            />
            <span>I consent to {company.name} processing my application data. *</span>
          </label>
          {declarationErrors.consent ? (
            <HelperText state="error">{declarationErrors.consent}</HelperText>
          ) : null}
        </div>
      ) : null}

      {form.formError ? (
        <BannerSmall state="error" showCloseButton={false}>
          {form.formError}
        </BannerSmall>
      ) : null}
      <button
        type="submit"
        disabled={form.sending}
        className="h-[40px] w-fit rounded-[10px] border border-border-btn-blue-pri-rest bg-bg-btn-blue-pri-rest px-[16px] text-body-s font-medium text-text-btn-blue-primary disabled:opacity-40"
      >
        {form.sending ? 'Submitting…' : 'Submit application'}
      </button>
    </form>
  )
}

export { PlainApplyPage }
