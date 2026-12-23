'use client'

import { type ReactElement, type ReactNode } from 'react'

import { QuestionControl, type QuestionControlProps } from '@/components/careers/question-field'
import { useCandidateApplication } from '@/components/careers/use-candidate-application'
import { Button, BannerSmall, Check, Checkbox, HelperText } from '@/components/ui'
import { LEGAL_TEXT } from '@/lib/careers/legal-text'
import { marketName, toCountryCode } from '@/lib/markets'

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
  // A job in several markets asks which one the candidate applies from; one market needs no question.
  const markets = job.markets ?? []
  const asksCountry = markets.length > 1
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
          <p className="text-[15.9px] leading-[24px] font-semibold text-text-primary">
            Your application was received successfully.
          </p>
          <p className="text-[14px] leading-[26.5px] tracking-[0.2px] text-text-secondary">
            We&apos;ll contact you if there are next steps.
          </p>
        </div>
      </div>
    )
  }

  return (
    <form noValidate onSubmit={form.handleSubmit} className="flex flex-col gap-[16px]">
      <div className="flex flex-col gap-[20px] py-[16px]">
        {job.questions.map((question) => (
          <FormField key={question.key} {...form.fieldOf(question)} />
        ))}
        {asksCountry ? (
          <div className="flex flex-col gap-[6px]">
            <label
              htmlFor={`${form.idPrefix}-country`}
              className="flex h-[9px] items-center pl-[3px] text-body-xs leading-none font-medium-550 text-text-primary"
            >
              Country you are applying from
              <span aria-hidden="true" className="ml-[4px] text-[9px] text-text-error">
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
              {markets.map((code) => (
                <option key={code} value={toCountryCode(code)}>
                  {marketName(code)}
                </option>
              ))}
            </select>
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
        <Button
          type="submit"
          variant="primary"
          accent="blue"
          size="md"
          disabled={preview || form.sending}
          className="h-[40px]! w-full rounded-[10px]!"
        >
          SUBMIT APPLICATION
        </Button>
        {preview ? (
          <p className="text-body-xs text-text-tertiary">
            This is a preview, so applications can&apos;t be sent.
          </p>
        ) : null}
        <p className="text-[9.6px] leading-[15.36px] text-text-tertiary">{LEGAL_TEXT}</p>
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

interface FormFieldProps {
  control: QuestionControlProps
  error?: string
}

/** One question: its label with the required mark, its description, the input and any error. */
function FormField({ control, error }: FormFieldProps): ReactElement {
  const { question, inputId } = control
  // Autofill has no input of its own, so its label is not tied to one.
  const isButtonOnly = question.type === 'autofill_resume'
  return (
    <div className="flex flex-col gap-[6px]">
      <div className="flex flex-col gap-[2px]">
        {isButtonOnly ? (
          <span className="flex h-[9px] items-center pl-[3px] text-body-xs leading-none font-medium-550 text-text-primary">
            {question.label}
          </span>
        ) : (
          <label
            htmlFor={inputId}
            className="flex h-[9px] items-center pl-[3px] text-body-xs leading-none font-medium-550 text-text-primary"
          >
            {question.label}
            {question.required ? (
              <span aria-hidden="true" className="ml-[4px] text-[9px] text-text-error">
                *
              </span>
            ) : null}
          </label>
        )}
        {question.description ? (
          <span className="text-[12px] leading-[19.2px] text-text-secondary">
            {question.description}
          </span>
        ) : null}
      </div>
      <QuestionControl {...control} />
      {error ? <HelperText state="error">{error}</HelperText> : null}
    </div>
  )
}

/**
 * The page footer on the application tab, centred under the content (9346:561694,
 * 9346:561739). The OPEN HR mark is a vector in the design and is not drawn here.
 */
function PoweredBy(): ReactElement {
  return (
    <div className="flex items-center gap-[8px]">
      <span className="text-[12px] leading-[19.2px] text-text-tertiary">Powered by</span>
      <span className="text-[13px] leading-[19.5px] font-semibold text-text-primary">OPEN HR</span>
    </div>
  )
}

export { CandidateApplicationForm, PoweredBy }
export type { CandidateApplicationFormProps }
