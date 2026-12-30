'use client'

import { useMemo, type ReactElement, type ReactNode } from 'react'

import { QuestionField } from '@/components/careers/question-field'
import { useCandidateApplication } from '@/components/careers/use-candidate-application'
import {
  BannerSmall,
  Check,
  Checkbox,
  FlowButton,
  HelperText,
  InputSelection,
} from '@/components/ui'
import { LabelWrapper } from '@/components/ui/input/label-wrapper'
import { candidateCountries } from '@/lib/careers/application'
import { LEGAL_TEXT } from '@/lib/careers/legal-text'
import { autofillFirst } from '@/lib/jobs/application-form'

import type { CareersJob } from '@/lib/careers/types'

interface CandidateApplicationFormProps {
  /** Named in the consent tick-box. */
  companyName: string
  job: CareersJob
  /** The job creation flow's preview: the form can be tried, but not sent. Not in Figma. */
  preview?: boolean
}

/**
 * The application form a candidate fills in. Figma: 9346:561694 (the form),
 * 9346:561739 (the received state).
 */
function CandidateApplicationForm({
  companyName,
  job,
  preview = false,
}: CandidateApplicationFormProps): ReactElement {
  // The API needs the candidate's country. A job in just one needs no question.
  const { markets } = job
  const countries = useMemo(() => (markets ? candidateCountries(markets) : []), [markets])
  const asksCountry = countries.length > 1
  const { declaration, declarationErrors, declare, ...form } = useCandidateApplication(job, {
    questions: job.questions,
    asksCountry,
  })

  if (form.received) {
    return (
      <div
        role="status"
        className="flex flex-col gap-[24px] rounded-[20px] bg-bg-banner-success pt-[18px] pr-[20px] pb-[28px] pl-[20px]"
      >
        {/* The check circle is #448039 in 9346:561739; no token has that green. */}
        <span className="flex size-[31.5px] items-center justify-center rounded-full bg-[#448039]">
          {/* Figma: the check glyph is 12.69 × 11.61px in a 13px frame. */}
          <Check className="h-[11.61px] w-[12.69px] text-text-inverted" />
        </span>
        <div className="flex flex-col gap-[14px]">
          <p className="text-[15.9px] leading-[24px] font-semibold text-trim-cap-lines text-text-primary">
            Your application was received successfully.
          </p>
          <p className="text-[14px] leading-[26.5px] tracking-[0.2px] text-trim-cap-lines text-text-secondary">
            We&apos;ll contact you if there are next steps.
          </p>
        </div>
      </div>
    )
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit}
      className="flex flex-col gap-[20px] px-[8px] py-[16px] md:px-[18px]"
    >
      {/* Figma: 20px between questions, and 16px more after Autofill. */}
      <div className="flex flex-col gap-[20px] [&>[data-question^=autofill]]:mb-[16px]">
        {autofillFirst(job.questions).map((question) => {
          const { control, error, note, revision } = form.fieldOf(question)
          return (
            <QuestionField
              key={`${question.key}:${revision}`}
              {...control}
              error={error}
              note={note}
            />
          )
        })}
        {asksCountry ? (
          // Not in Figma: asked unless the job is open in just one country.
          <div className="flex flex-col gap-[6px]">
            <LabelWrapper
              prod
              required
              label="Country you live in"
              htmlFor={`${form.idPrefix}-country`}
            />
            <InputSelection
              id={`${form.idPrefix}-country`}
              label="Country you live in"
              showLabel={false}
              aria-label="Country you live in"
              searchable
              required
              placeholder="Select a country"
              errorText={declarationErrors.country}
              value={declaration.country}
              options={countries.map(({ code, name }) => ({ value: code, label: name }))}
              onChange={(next) => declare({ country: Array.isArray(next) ? next[0] : next })}
            />
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-[16px] py-[20px]">
        <div className="flex flex-col gap-[8px]">
          <ConsentTick
            id={`${form.idPrefix}-privacy`}
            checked={declaration.privacyAcknowledged}
            error={declarationErrors.privacyAcknowledged}
            onChange={(checked) => declare({ privacyAcknowledged: checked })}
          >
            I have read the{' '}
            {job.privacyNoticeUrl ? (
              <a
                href={job.privacyNoticeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-text-primary underline"
              >
                privacy notice
              </a>
            ) : (
              'privacy notice'
            )}{' '}
            and understand how my data is used.
          </ConsentTick>
          {job.consentRequired ? (
            <ConsentTick
              id={`${form.idPrefix}-consent`}
              checked={declaration.consent}
              error={declarationErrors.consent}
              onChange={(checked) => declare({ consent: checked })}
            >
              I consent to {companyName || 'the employer'} processing my application data.
            </ConsentTick>
          ) : null}
        </div>
        {form.formError ? (
          <BannerSmall state="error" showCloseButton={false}>
            {form.formError}
          </BannerSmall>
        ) : null}
        <FlowButton
          type="submit"
          variant="primary"
          size="md"
          disabled={preview || form.sending}
          className="w-full"
        >
          SUBMIT APPLICATION
        </FlowButton>
        {preview ? (
          <p className="text-body-xs text-text-tertiary">
            This is a preview, so applications can&apos;t be sent.
          </p>
        ) : null}
        {/* Figma draws it at 9.6px; 12px (13px wide) so it can be read (the user's call, 29 Dec). */}
        <p className="text-[12px] leading-[19px] text-trim-cap-lines text-text-tertiary min-[100rem]:text-[13px] min-[100rem]:leading-[20px]">
          {LEGAL_TEXT}
        </p>
      </div>
    </form>
  )
}

interface ConsentTickProps {
  id: string
  checked: boolean
  error?: string
  onChange: (checked: boolean) => void
  children: ReactNode
}

/**
 * A required tick-box above the submit button. Not in Figma, whose form has
 * only the legal line: consent must be given by the candidate, so it is asked
 * for, as on the plain apply page. The label sits outside Checkbox because it
 * can hold a link.
 */
function ConsentTick({ id, checked, error, onChange, children }: ConsentTickProps): ReactElement {
  const errorId = `${id}-error`
  return (
    <div className="flex flex-col gap-[6px]">
      <div className="flex items-start gap-[4px]">
        <Checkbox
          id={id}
          size={15}
          textPosition="none"
          checked={checked}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(event.target.checked)}
        />
        <label
          htmlFor={id}
          className="min-w-0 cursor-pointer pt-[1px] text-[12px] leading-[19.2px] text-text-secondary"
        >
          {children}
          <span aria-hidden="true" className="ml-[4px] text-[9px] text-text-error">
            *
          </span>
        </label>
      </div>
      {error ? (
        <HelperText id={errorId} state="error">
          {error}
        </HelperText>
      ) : null}
    </div>
  )
}

export { CandidateApplicationForm }
export type { CandidateApplicationFormProps }
