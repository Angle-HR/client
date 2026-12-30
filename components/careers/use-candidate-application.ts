import { useSearchParams } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'

import { getApiError, getFieldErrors } from '@/lib/api-error'
import {
  isAcceptedFile,
  validateApplication,
  validateDeclaration,
  type AnswerValue,
  type ApplicationAnswers,
  type ApplicationErrors,
  type Declaration,
} from '@/lib/careers/application'
import { autofillAnswers, readResume } from '@/lib/careers/resume-autofill'
import { resumeText } from '@/lib/careers/resume-text'
import { countriesIn, toCountryCode } from '@/lib/markets'
import { useSubmitApplication } from '@/lib/mutations'

import type { CareersJob } from '@/lib/careers/types'
import type { FormQuestion } from '@/lib/jobs/application-form'

/** Not in Figma: what the autofill button says under it. */
const AUTOFILL_FAILED =
  'We couldn’t read details from that file. Try a PDF or Word file, or fill in the form.'

function autofillNote({ state, name }: { state: 'reading' | 'done' | 'failed'; name: string }) {
  if (state === 'reading') return `Reading ${name}…`
  if (state === 'done') return `Filled in from ${name}. Check the answers before you apply.`
  return undefined
}

/** Only the answers still empty in `previous`: what typing meanwhile filled stays. */
function pickEmpty(found: ApplicationAnswers, previous: ApplicationAnswers): ApplicationAnswers {
  return Object.fromEntries(
    Object.entries(found).filter(([key]) => {
      const value = previous[key]
      return (
        value === undefined ||
        value === null ||
        (typeof value === 'string' && !value.trim()) ||
        (Array.isArray(value) && value.length === 0)
      )
    }),
  )
}

interface CandidateApplicationOptions {
  /** The questions the page draws. Only these are checked. */
  questions: readonly FormQuestion[]
  /** Whether the page draws a country field, which then has to be filled in. */
  asksCountry: boolean
}

/**
 * A candidate's application to one job: what they typed and ticked, what is wrong with it, and
 * sending it. Both public addresses of a job use it, /company/<slug>/jobs/<id> and /j/<id>/apply,
 * so they can only differ in how they look and in the options above.
 */
function useCandidateApplication(
  job: CareersJob,
  { questions, asksCountry }: CandidateApplicationOptions,
) {
  const idPrefix = useId()
  const submit = useSubmitApplication(job, useSearchParams().get('src') ?? undefined)
  const [answers, setAnswers] = useState<ApplicationAnswers>({})
  const [errors, setErrors] = useState<ApplicationErrors>({})
  // The boxes start unticked: agreeing has to be the candidate's own act.
  const [declaration, setDeclaration] = useState<Declaration>(() => {
    const [only, ...others] = countriesIn(job.markets ?? [])
    return {
      country: only && others.length === 0 ? only : '',
      privacyAcknowledged: false,
      consent: false,
    }
  })
  const [declarationErrors, setDeclarationErrors] = useState<
    ReturnType<typeof validateDeclaration>
  >({})
  const [formError, setFormError] = useState('')
  // "Autofill with resume": what it's doing, and a count per question it
  // filled, so a field that keeps its own typed text starts again from the
  // filled answer.
  const [resume, setResume] = useState<{ state: 'reading' | 'done' | 'failed'; name: string }>()
  const [refilled, setRefilled] = useState<Record<string, number>>({})
  const [received, setReceived] = useState(false)

  // A field's error clears as soon as the candidate changes it.
  function changeAnswer(key: string, value: AnswerValue): void {
    setAnswers((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => {
      if (!(key in previous)) return previous
      const next = { ...previous }
      delete next[key]
      return next
    })
  }

  /**
   * Reads the CV in the browser and fills in the empty answers it has details
   * for, the CV question included. Nothing typed is replaced.
   */
  async function autofill(file: File): Promise<void> {
    setResume({ state: 'reading', name: file.name })
    try {
      const details = readResume(await resumeText(file))
      let found = autofillAnswers(questions, details, file, answers)
      // The CV question takes the file only if it takes that type.
      found = Object.fromEntries(
        Object.entries(found).filter(([key, value]) => {
          if (!Array.isArray(value)) return true
          const question = questions.find((q) => q.key === key)
          const rules = question?.config.accept?.length
            ? question.config
            : { ...question?.config, accept: ['.docx', '.dotx', '.pdf'] }
          return value.every((item) => !(item instanceof File) || isAcceptedFile(item, rules))
        }),
      )
      const keys = Object.keys(found)
      if (keys.length === 0) {
        setResume({ state: 'failed', name: file.name })
        return
      }
      setAnswers((previous) => ({ ...found, ...previous, ...pickEmpty(found, previous) }))
      setErrors((previous) => {
        const next = { ...previous }
        for (const key of keys) delete next[key]
        return next
      })
      setRefilled((previous) => {
        const next = { ...previous }
        for (const key of keys) next[key] = (next[key] ?? 0) + 1
        return next
      })
      setResume({ state: 'done', name: file.name })
    } catch {
      setResume({ state: 'failed', name: file.name })
    }
  }

  function declare(change: Partial<Declaration>): void {
    setDeclaration((previous) => ({ ...previous, ...change }))
    const changed = Object.keys(change).map((key) => [key, undefined])
    setDeclarationErrors((previous) => ({ ...previous, ...Object.fromEntries(changed) }))
  }

  /** Puts the API's per-answer messages on their questions; anything else goes above the button. */
  function showSubmitError(error: unknown): void {
    const found: ApplicationErrors = {}
    let message = ''
    for (const item of getFieldErrors(error)) {
      const id = /^answers\.(.+)$/.exec(item.path)?.[1]
      const question = id ? questions.find((q) => (q.id ?? q.key) === id) : undefined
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

  /** Not in Figma: Submit is far below the first questions, so a problem up there is brought into view. */
  function showFirstError(form: HTMLElement, found: ApplicationErrors): void {
    const first = questions.find((question) => question.key in found)
    if (!first) return
    const block = Array.from(form.querySelectorAll<HTMLElement>('[data-question-key]')).find(
      (element) => element.dataset.questionKey === first.key,
    )
    block?.scrollIntoView?.({ block: 'center' })
    block
      ?.querySelector<HTMLElement>('input:not([type="file"]), textarea, button')
      ?.focus({ preventScroll: true })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const consentRequired = job.consentRequired ?? false
    const wrong = validateApplication(questions, answers)
    const missing = validateDeclaration(declaration, consentRequired)
    // A field that isn't on the page can't be filled in.
    if (!asksCountry) delete missing.country
    setErrors(wrong)
    setDeclarationErrors(missing)
    if (Object.keys(wrong).length > 0 || Object.keys(missing).length > 0) {
      showFirstError(event.currentTarget, wrong)
      return
    }
    setFormError('')
    submit.mutate(
      {
        answers,
        declaration: {
          country: declaration.country || undefined,
          privacyAcknowledged: declaration.privacyAcknowledged,
          consent: consentRequired && declaration.consent,
        },
      },
      { onSuccess: () => setReceived(true), onError: showSubmitError },
    )
  }

  /** What one question's field needs: `control` for QuestionControl, and the message under it. */
  function fieldOf(question: FormQuestion) {
    const invalid = question.key in errors
    if (question.type === 'autofill_resume')
      return {
        control: {
          question,
          inputId: `${idPrefix}-${question.key}`,
          // The file is read here, not kept as an answer: it isn't sent as one.
          onChange: (value: AnswerValue) => {
            const file = Array.isArray(value) ? value[0] : undefined
            if (file instanceof File) void autofill(file)
          },
          invalid: false,
          reading: resume?.state === 'reading',
        },
        error: resume?.state === 'failed' ? AUTOFILL_FAILED : undefined,
        note: resume ? autofillNote(resume) : undefined,
        revision: 0,
      }
    return {
      control: {
        question,
        inputId: `${idPrefix}-${question.key}`,
        placeholder: job.placeholders[question.key],
        value: answers[question.key],
        onChange: (value: AnswerValue) => changeAnswer(question.key, value),
        invalid,
        // Where a phone question starts: the country picked, else the job's first.
        country: declaration.country || toCountryCode(job.markets?.[0] ?? ''),
      },
      error: errors[question.key] ?? undefined,
      note: undefined,
      /** Goes up each time autofill fills this question; use it in the field's key. */
      revision: refilled[question.key] ?? 0,
    }
  }

  return {
    idPrefix,
    fieldOf,
    declaration,
    declarationErrors,
    declare,
    formError,
    sending: submit.isPending,
    received,
    handleSubmit,
  }
}

export { useCandidateApplication }
