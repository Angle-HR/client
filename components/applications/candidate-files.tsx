'use client'

import { useEffect, useState, type ReactElement, type ReactNode } from 'react'

import { ParsedResumeView } from '@/components/applications/parsed-resume'
import { PdfPages, ResumePlaceholder } from '@/components/applications/pdf-pages'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { TextButton } from '@/components/ui'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { useApplicationFileLink } from '@/lib/queries'
import { requests } from '@/lib/requests'

import type { ApplicantFile } from '@/lib/applications/api'

/** Opens one of an application's files in a new tab, through a link that works for five minutes. */
async function openApplicationFile(jobId: string, appId: string, fileId: string): Promise<void> {
  const link = await requests.getApplicationFileLink(jobId, appId, fileId)
  if (link.url) window.open(link.url, '_blank', 'noopener')
}

/**
 * The file's bytes, for drawing its pages. The storage link is signed as an
 * attachment, so a browser frame would download it instead of showing it.
 * Null while it loads, false when it can't be fetched.
 */
function useFileBytes(url: string | undefined): ArrayBuffer | null | false {
  const [bytes, setBytes] = useState<ArrayBuffer | null | false>(null)
  useEffect(() => {
    if (!url) return
    let cancelled = false
    void fetch(url)
      .then(async (response) => (response.ok ? response.arrayBuffer() : false))
      .then((buffer) => {
        if (!cancelled) setBytes(buffer)
      })
      .catch(() => {
        if (!cancelled) setBytes(false)
      })
    return () => {
      cancelled = true
    }
  }, [url])
  return bytes
}

/** The first PDF the candidate uploaded, taken as their resume. */
function findResume(files: ApplicantFile[]): ApplicantFile | undefined {
  return files.find(
    (file) => file.contentType === 'application/pdf' || /\.pdf$/i.test(file.filename),
  )
}

/**
 * A section's 13px capitals with a 12px icon 3px before them, trimmed to the
 * capitals as Figma draws them. Figma oddity, kept: Screening questions is
 * Semi Bold and Applicant resume Medium.
 */
function SectionTitle({
  children,
  icon,
  weight = 'medium',
  className = '',
}: {
  children: string
  icon?: string
  weight?: 'medium' | 'semibold'
  className?: string
}): ReactElement {
  return (
    <h3
      className={`flex items-center gap-[3px] text-body-s text-text-secondary uppercase ${weight === 'semibold' ? 'font-semibold' : 'font-medium'} ${className}`}
    >
      {icon ? <DashboardIcon name={icon} size={12} /> : null}
      <span className="text-trim-cap truncate-cap">{children}</span>
    </h3>
  )
}

interface ResumeProps {
  jobId: string
  appId: string
  file: ApplicantFile
  onError: (cause: unknown) => void
  /** Under the resume: Figma's "Submitted …" line. */
  footer?: ReactNode
}

type ResumeView = 'original' | 'parsed'

const RESUME_VIEWS: ReadonlyArray<{ key: ResumeView; label: string }> = [
  { key: 'original', label: 'Original' },
  { key: 'parsed', label: 'Parsed' },
]

/**
 * Figma 10670:729591: the title, Original or Parsed, and Download in a 26px
 * row 6px apart; the resume as the candidate uploaded it, or as it was read
 * (Parsed, 10670:730212), 28px under it, at most 700px wide; then the footer.
 * 12px in and 28px apart throughout.
 */
function Resume({ jobId, appId, file, onError, footer }: ResumeProps): ReactElement {
  const link = useApplicationFileLink(jobId, appId, file.id)
  const bytes = useFileBytes(link.data?.url)
  const [view, setView] = useState<ResumeView>('original')
  const [switched, setSwitched] = useState(false)
  return (
    <section
      // Not in Figma: the two views differ in height, and Parsed is one line
      // while it loads. Once they switch, this stays at least as tall as the
      // window, so the panel can't run out of room and scroll under the pointer.
      className={`flex flex-col gap-[28px] p-[12px] ${switched ? 'min-h-dvh' : ''}`}
    >
      <div className="flex h-[26px] items-center gap-[6px]">
        <SectionTitle icon="document-text-solid" className="min-w-0 flex-1">
          Applicant resume
        </SectionTitle>
        <SegmentedControl
          options={RESUME_VIEWS}
          value={view}
          onValueChange={(next) => {
            setView(next)
            setSwitched(true)
          }}
          aria-label="Resume view"
        />
        <TextButton
          size="md"
          wrapped
          underline="never"
          iconRight={<DashboardIcon name="arrow-down-tray-solid" size={11} />}
          iconRightSize={11}
          onClick={() =>
            void openApplicationFile(jobId, appId, file.id).catch((cause: unknown) =>
              onError(cause),
            )
          }
        >
          Download
        </TextButton>
      </div>
      <div>
        {view === 'parsed' ? <ParsedResumeView jobId={jobId} appId={appId} /> : null}
        {/* Kept while Parsed shows, so coming back doesn't draw it again. Its
            width stays too, as the pages are drawn to it. */}
        <div
          data-resume-original=""
          className={`max-w-[700px] ${view === 'parsed' ? 'invisible h-0 overflow-hidden' : ''}`}
        >
          {bytes ? (
            <PdfPages data={bytes} title={file.filename} />
          ) : bytes === null && !link.isError ? (
            <ResumePlaceholder />
          ) : null}
        </div>
      </div>
      {footer}
    </section>
  )
}

interface AttachmentsProps {
  jobId: string
  appId: string
  files: ApplicantFile[]
  onError: (cause: unknown) => void
}

/** The files other than the resume, each with a download. */
function Attachments({ jobId, appId, files, onError }: AttachmentsProps): ReactElement | null {
  if (files.length === 0) return null
  return (
    // Not in Figma, which has no other files: laid out as the sections above.
    <section className="flex flex-col gap-[28px] p-[12px]">
      <SectionTitle>Other attachments</SectionTitle>
      <ul className="flex flex-col gap-[8px]">
        {files.map((file) => (
          <li
            key={file.id}
            className="flex items-center justify-between gap-[12px] rounded-lg-10 bg-bg-transparent-lighter px-[12px] py-[8px]"
          >
            <span className="flex min-w-0 items-center gap-[8px] text-body-xs leading-19_2 text-text-primary">
              <span className="inline-flex text-text-tertiary">
                <DashboardIcon name="document-text-solid" size={13} />
              </span>
              <span className="truncate">{file.filename}</span>
            </span>
            <TextButton
              size="sm"
              onClick={() =>
                void openApplicationFile(jobId, appId, file.id).catch((cause: unknown) =>
                  onError(cause),
                )
              }
            >
              Download
            </TextButton>
          </li>
        ))}
      </ul>
    </section>
  )
}

export { Attachments, Resume, SectionTitle, findResume, openApplicationFile }
