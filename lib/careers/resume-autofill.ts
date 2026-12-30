/**
 * What "Autofill with resume" fills in: the contact details found in a CV's
 * text, put on the questions that ask for them. Only empty answers are filled,
 * so nothing the candidate typed is replaced.
 */

import type { AnswerValue, ApplicationAnswers } from '@/lib/careers/application'
import type { FormQuestion } from '@/lib/jobs/application-form'

interface ResumeDetails {
  name?: string
  email?: string
  phone?: string
  location?: string
  linkedin?: string
  website?: string
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/
const LINKEDIN = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w%-]+\/?/i
const URL_LIKE =
  /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/[\w./%#?=&-]*)?/gi
const PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,5}\)[\s.-]?)?\d[\d\s.-]{6,}\d/g
/** "London, UK", "Lagos, Nigeria", "San Francisco, CA". */
const PLACE = /^[A-Z][A-Za-zÀ-ÿ'.-]+(?: [A-Z][A-Za-zÀ-ÿ'.-]+)*, ?[A-Z][A-Za-zÀ-ÿ'. -]+$/
const HEADINGS = /^(curriculum vitae|resume|résumé|cv|profile|summary|contact|personal details)$/i

function titleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (_, start, letter) => start + letter.toUpperCase())
}

/** The CV's header pieces: its lines, split again on the bars and bullets that join them. */
function headerParts(lines: string[]): string[] {
  return lines
    .slice(0, 15)
    .flatMap((line) => line.split(/\s*[|•·●▪◦]\s*|\s{3,}/))
    .map((part) => part.trim())
    .filter(Boolean)
}

function findPhone(text: string): string | undefined {
  for (const match of text.matchAll(PHONE)) {
    const candidate = match[0].trim()
    const digits = candidate.replace(/\D/g, '')
    // A year range ("2019 - 2023") or a date isn't a phone number.
    if (digits.length < 9 || digits.length > 15) continue
    if (/^(19|20)\d{2}\D+(19|20)\d{2}$/.test(candidate)) continue
    return candidate.replace(/\s{2,}/g, ' ')
  }
  return undefined
}

function findName(parts: string[], email?: string): string | undefined {
  for (const part of parts.slice(0, 6)) {
    if (HEADINGS.test(part)) continue
    if (/[@\d/:]/.test(part) || part === email) continue
    const words = part.split(/\s+/)
    if (words.length < 2 || words.length > 4) continue
    if (!words.every((word) => /^[\p{L}][\p{L}'.-]*$/u.test(word))) continue
    // A heading in capitals reads better as a name in title case.
    return part === part.toUpperCase() ? titleCase(part) : part
  }
  return undefined
}

function findWebsite(text: string, email?: string): string | undefined {
  const domain = email?.split('@')[1]?.toLowerCase()
  for (const match of text.matchAll(URL_LIKE)) {
    const url = match[0].replace(/[.,)]+$/, '')
    const lower = url.toLowerCase()
    if (lower.includes('linkedin.com') || (domain && lower.endsWith(domain))) continue
    // An email's local part ("jane.doe") isn't a site.
    if (email?.toLowerCase().includes(lower)) continue
    if (
      /github\.com|gitlab\.com|behance\.net|dribbble\.com|\.dev\b|\.io\b|https?:\/\//i.test(url) ||
      /\//.test(url)
    )
      return url
  }
  return undefined
}

/** The contact details in a CV's text. Anything not found is left out. */
function readResume(text: string): ResumeDetails {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  const parts = headerParts(lines)
  const email = EMAIL.exec(text)?.[0]
  const name = findName(parts, email)
  return {
    name,
    email,
    phone: findPhone(text),
    location: parts.find((part) => part !== name && PLACE.test(part)),
    linkedin: LINKEDIN.exec(text)?.[0],
    website: findWebsite(text, email),
  }
}

function isEmpty(value: AnswerValue | undefined): boolean {
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

const withoutProtocol = (url: string) => url.replace(/^https?:\/\//i, '')

/**
 * The answers autofill gives: each detail on the question that asks for it,
 * where that question is still empty. The CV goes on the first CV question.
 */
function autofillAnswers(
  questions: readonly FormQuestion[],
  details: ResumeDetails,
  file: File | null,
  answers: ApplicationAnswers,
): ApplicationAnswers {
  const found: ApplicationAnswers = {}
  const give = (question: FormQuestion | undefined, value: AnswerValue | undefined) => {
    if (!question || value === undefined || value === '') return
    if (!isEmpty(answers[question.key]) || question.key in found) return
    found[question.key] = value
  }
  const label = (question: FormQuestion) => question.label.toLowerCase()
  const short = questions.filter((question) => question.type === 'short_text')
  const links = questions.filter((question) => question.type === 'link')

  give(
    questions.find((q) => q.system_key === 'full_name') ??
      short.find((q) => /\b(full )?name\b/.test(label(q)) && !/company|first|last/.test(label(q))),
    details.name,
  )
  give(
    questions.find((q) => q.system_key === 'email' || q.type === 'email'),
    details.email,
  )
  give(
    questions.find((q) => q.type === 'phone_number'),
    details.phone?.replace(/[^\d+]/g, ''),
  )
  give(
    short.find(
      (q) => q.key === 'location' || /^(location|city|where are you based)\b/.test(label(q)),
    ),
    details.location,
  )
  const linkedin = links.find((q) => /linkedin|social/.test(label(q)))
  give(linkedin, details.linkedin && withoutProtocol(details.linkedin))
  give(
    links.find((q) => q !== linkedin && /portfolio|github|website|site/.test(label(q))),
    details.website && withoutProtocol(details.website),
  )
  if (file)
    give(
      questions.find((q) => q.type === 'file_upload' && /\b(cv|resume|résumé)\b/.test(label(q))),
      [file],
    )
  return found
}

export { autofillAnswers, readResume }
export type { ResumeDetails }
