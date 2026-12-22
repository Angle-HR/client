'use client'

import { useSearchParams } from 'next/navigation'
import { useId, useState, type FormEvent, type ReactElement, type ReactNode } from 'react'

import { QuestionControl } from '@/components/careers/question-field'
import { Button, BannerSmall, Check, Checkbox, HelperText } from '@/components/ui'
import { getApiError, getFieldErrors } from '@/lib/api-error'
import {
  validateApplication,
  validateConsents,
  type AnswerValue,
  type ApplicationAnswers,
  type ApplicationErrors,
} from '@/lib/careers/application'
import { marketName } from '@/lib/markets'
import { useSubmitApplication } from '@/lib/mutations'

import type { CareersJob } from '@/lib/careers/types'
import type { FormQuestion } from '@/lib/jobs/application-form'

interface CandidateApplicationFormProps {
  /** Named in the consent tick-box. */
  companyName: string
  job: CareersJob
  /** The job creation flow's preview: the form can be tried, but not sent. Not in Figma. */
  preview?: boolean
}

/** The legal line under the submit button, as drawn in 9346:561694. */
const LEGAL_TEXT =
  "By submitting you accept our Privacy policy, terms and conditions. We may use AI tools to support parts of the hiring process, reviewing applications, analysing resumes, or flagging inconsistencies in application materials. These tools assist our recruitment team but don't replace human judgment; final hiring decisions are always made by humans. Contact us for more information on how your data is processed."

/**
 * The application form a candidate fills in. Figma: 9346:561694 (the form),
 * 9346:561739 (the received state).
 */
function CandidateApplicationForm({
  companyName,
  job,
  preview = false,
}: CandidateApplicationFormProps): ReactElement {
  const idPrefix = useId()
  const [answers, setAnswers] = useState<ApplicationAnswers>({})
  const [errors, setErrors] = useState<ApplicationErrors>({})
  const [received, setReceived] = useState(false)
  // A job in several markets asks which one the candidate applies from; one market needs no question.
  const markets = job.markets ?? []
  const [market, setMarket] = useState('')
  const [marketMissing, setMarketMissing] = useState(false)
  // Both start unticked: agreeing has to be the candidate's own act.
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false)
  const [consent, setConsent] = useState(false)
  const [consentErrors, setConsentErrors] = useState<ReturnType<typeof validateConsents>>({})
  const consentRequired = job.consentRequired ?? false
  const [formError, setFormError] = useState('')
  const submit = useSubmitApplication(job, useSearchParams().get('src') ?? undefined)

  function changeAnswer(key: string, value: AnswerValue): void {
    setAnswers((previous) => ({ ...previous, [key]: value }))
    // A field's error clears as soon as the candidate changes it.
    setErrors((previous) => {
      if (!(key in previous)) return previous
      const next = { ...previous }
      delete next[key]
      return next
    })
  }

  /** Puts the API's per-answer messages on their questions; anything else goes in the banner above the button. */
  function showSubmitError(error: unknown): void {
    const found: ApplicationErrors = {}
    let message = ''
    for (const item of getFieldErrors(error)) {
      const id = /^answers\.(.+)$/.exec(item.path)?.[1]
      const question = id ? job.questions.find((q) => (q.id ?? q.key) === id) : undefined
      if (question) found[question.key] = item.message
      else message = item.message
    }
    if (Object.keys(found).length > 0) {
      setErrors((previous) => ({ ...previous, ...found }))
      message ||= 'Check the highlighted answers and try again.'
    }
    setFormError(
      message || getApiError(error)?.message || "We couldn't send your application. Try again.",
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const found = validateApplication(job.questions, answers)
    setErrors(found)
    const needsMarket = markets.length > 1 && !market
    setMarketMissing(needsMarket)
    const unticked = validateConsents({ privacyAcknowledged, consent }, consentRequired)
    setConsentErrors(unticked)
    if (Object.keys(found).length > 0 || needsMarket || Object.keys(unticked).length > 0) return
    setFormError('')
    submit.mutate(
      {
        answers,
        market: market || undefined,
        declaration: { privacyAcknowledged, consent: consentRequired && consent },
      },
      { onSuccess: () => setReceived(true), onError: showSubmitError },
    )
  }

  if (received) {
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
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-[16px]">
      <div className="flex flex-col gap-[20px] py-[16px]">
        {job.questions.map((question) => (
          <FormField
            key={question.key}
            question={question}
            inputId={`${idPrefix}-${question.key}`}
            placeholder={job.placeholders[question.key]}
            value={answers[question.key]}
            error={errors[question.key]}
            invalid={question.key in errors}
            onChange={(value) => changeAnswer(question.key, value)}
          />
        ))}
        {markets.length > 1 ? (
          <div className="flex flex-col gap-[6px]">
            <label
              htmlFor={`${idPrefix}-market`}
              className="flex h-[9px] items-center pl-[3px] text-body-xs leading-none font-medium-550 text-text-primary"
            >
              Country you are applying from
              <span aria-hidden="true" className="ml-[4px] text-[9px] text-text-error">
                *
              </span>
            </label>
            <select
              id={`${idPrefix}-market`}
              value={market}
              aria-invalid={marketMissing}
              onChange={(event) => {
                setMarket(event.target.value)
                setMarketMissing(false)
              }}
              className="h-[40px] rounded-[10px] border border-border-transparent-light bg-transparent px-[8px] text-body-s text-text-primary"
            >
              <option value="">Select a country</option>
              {markets.map((code) => (
                <option key={code} value={code}>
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
            id={`${idPrefix}-privacy`}
            checked={privacyAcknowledged}
            error={consentErrors.privacyAcknowledged}
            onChange={(checked) => {
              setPrivacyAcknowledged(checked)
              setConsentErrors((previous) => ({ ...previous, privacyAcknowledged: undefined }))
            }}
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
          {consentRequired ? (
            <ConsentTick
              id={`${idPrefix}-consent`}
              checked={consent}
              error={consentErrors.consent}
              onChange={(checked) => {
                setConsent(checked)
                setConsentErrors((previous) => ({ ...previous, consent: undefined }))
              }}
            >
              I consent to {companyName || 'the employer'} processing my application data.
            </ConsentTick>
          ) : null}
        </div>
        {formError ? (
          <BannerSmall state="error" showCloseButton={false}>
            {formError}
          </BannerSmall>
        ) : null}
        <Button
          type="submit"
          variant="primary"
          accent="blue"
          size="md"
          disabled={preview || submit.isPending}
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
  question: FormQuestion
  inputId: string
  placeholder?: string
  value: AnswerValue | undefined
  /** Undefined while the field is valid; null when invalid with no copy to show. */
  error: string | null | undefined
  invalid: boolean
  onChange: (value: AnswerValue) => void
}

/** One question: its label with the required mark, its description, the input and any error. */
function FormField({
  question,
  inputId,
  placeholder,
  value,
  error,
  invalid,
  onChange,
}: FormFieldProps): ReactElement {
  // Autofill has no input of its own, so its label is not tied to one.
  const isButtonOnly = question.type === 'autofill_resume'
  // A missing required upload has no copy in the design, but a red border alone says nothing.
  const isUpload = question.type === 'file_upload' || question.type === 'image_upload'
  const shownError =
    error ?? (invalid && isUpload ? `Attach a file for "${question.label}".` : null)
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
      <QuestionControl
        question={question}
        surface="page"
        inputId={inputId}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        invalid={invalid}
      />
      {shownError ? <HelperText state="error">{shownError}</HelperText> : null}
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
