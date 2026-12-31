'use client'

import { useEffect, useEffectEvent, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { contactFromAnswers, currentRoleFromAnswers } from '@/lib/applications/contact'
import { formatDateTime } from '@/lib/dates'
import { marketName } from '@/lib/markets'

import type { ApplicantDetail } from '@/lib/applications/api'

/** Black on white in dark mode too: it's paper. */
function Part({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <section className="mt-[24px]">
      <h2 className="mb-[8px] border-b border-black/20 pb-[4px] text-[12px] font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}

/**
 * Print profile. Not in Figma: what they applied with, on paper or as a PDF.
 * The team's notes, tags and emails are left out, since a printout can go to
 * anyone, and the CV is its own file (Download CV). Nothing of it shows on
 * screen; globals.css hides the rest of the page from the printer.
 */
function PrintProfile({
  detail,
  jobTitle,
  stageName,
  onDone,
}: {
  detail: ApplicantDetail
  jobTitle: string
  stageName: string
  onDone: () => void
}): ReactElement {
  const contact = contactFromAnswers(detail.answers)
  const { role, company } = currentRoleFromAnswers(detail.answers)
  const screening = detail.answers.filter((answer) => answer.section === 'screening')
  const added = detail.contactInfo ?? []
  const links = [...detail.links, ...contact.links].map((link) => link.url)
  const reach = [
    ...new Set([detail.email, contact.phone, ...links, ...added.map((item) => item.value)]),
  ].filter(Boolean)
  const about = [
    role || company ? ['Current role', [role, company].filter(Boolean).join(' · ')] : null,
    detail.experience ? ['Experience', detail.experience] : null,
    detail.country ? ['Location', marketName(detail.country)] : null,
    contact.authorizedToWork === undefined
      ? null
      : ['Authorised to work', contact.authorizedToWork ? 'Yes' : 'No'],
  ].filter((row): row is [string, string] => row !== null)

  const finished = useEffectEvent(onDone)
  useEffect(() => {
    // The browser offers the page's title as the PDF's name.
    const title = document.title
    document.title = [detail.name, jobTitle].filter(Boolean).join(' - ')
    const end = (): void => finished()
    window.addEventListener('afterprint', end)
    // After the paint, so the sheet is there to print.
    const timer = setTimeout(() => window.print(), 50)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('afterprint', end)
      document.title = title
    }
  }, [detail.name, jobTitle])

  return createPortal(
    <div
      data-print-sheet
      className="hidden bg-white text-[12px] leading-[1.5] text-black print:block"
    >
      <h1 className="text-[22px] leading-[1.3] font-semibold wrap-anywhere">{detail.name}</h1>
      <p>{[jobTitle, stageName].filter(Boolean).join(' · ')}</p>
      {detail.submittedAt ? <p>Applied {formatDateTime(detail.submittedAt)}</p> : null}
      <Part title="Contact details">
        {reach.map((line) => (
          <p key={line} className="wrap-anywhere">
            {line}
          </p>
        ))}
      </Part>
      {about.length > 0 ? (
        <Part title="About">
          {about.map(([label, value]) => (
            <p key={label}>
              {label}: {value}
            </p>
          ))}
        </Part>
      ) : null}
      {screening.length > 0 ? (
        <Part title="Screening questions">
          {screening.map((answer) => (
            <div key={answer.questionId} className="mb-[12px] break-inside-avoid">
              <p className="font-semibold">{answer.label}</p>
              <p className="wrap-anywhere whitespace-pre-line">
                {answer.fileId ? 'Sent as a file' : answer.text || '—'}
              </p>
            </div>
          ))}
        </Part>
      ) : null}
    </div>,
    document.body,
  )
}

export { PrintProfile }
