'use client'

import { useEffect, useRef, useState, type ReactElement, type ReactNode, type Ref } from 'react'

import { Skeleton } from '@/components/ui'
import { contractBody, contractParts } from '@/lib/contracts/contract'
import { PAGE_PADDING } from '@/lib/contracts/fields'

import type { ContractDocument, ContractField, ContractPart } from '@/lib/contracts/contract'
import type { PDFDocumentProxy } from 'pdfjs-dist'

interface ContractDocumentViewProps {
  document: ContractDocument
  title: string
  renderField: (field: ContractField) => ReactNode
  /** Lets the words be changed. Only a template has any: an uploaded file is shown as it is. */
  onBodyChange?: (body: string) => void
  ref?: Ref<HTMLDivElement>
}

/** Figma: a 1px border/Transparent/light line, 3px corners and two soft shadows, 4px blurred. */
const SHEET =
  'relative rounded-[3px] border border-border-transparent-light bg-bg-secondary shadow-[0_1px_4px_0_rgb(0_0_0/0.03),0_0_4px_0_rgb(0_0_0/0.03)]'

const PART_TEXT: Record<ContractPart['kind'], string> = {
  title: 'text-[21.1px] leading-[1.4] font-semibold',
  heading: 'text-[15.9px] leading-[1.4] font-semibold',
  text: 'text-body-s leading-19_5 font-medium',
}

/**
 * The contract's page, 800 wide, with its fields on top (Figma 11311:256300).
 * The editor, its preview and the candidate's page all draw it with this. A
 * field sits in the paragraph or page it hangs from (`data-part`), so it
 * follows the words as they change.
 */
function ContractDocumentView({
  document,
  title,
  renderField,
  onBodyChange,
  ref,
}: ContractDocumentViewProps): ReactElement {
  const inPart = (part: number, last: boolean): ReactNode =>
    document.fields
      // One whose paragraph has gone stays with the last.
      .filter((field) => field.part === part || (last && field.part > part))
      .map((field) => renderField(field))

  if (document.source === 'upload') {
    return (
      <div ref={ref} role="document" aria-label={title} className="w-[800px]">
        <PdfSheets url={document.file?.url ?? ''} title={title}>
          {inPart}
        </PdfSheets>
      </div>
    )
  }

  const parts = contractParts(document.body)
  return (
    <div
      ref={ref}
      role="document"
      aria-label={title}
      className={`${SHEET} flex min-h-[998px] w-[800px] flex-col gap-[20px] p-[77px]`}
    >
      {parts.map((part, index) => (
        // Parts have no id of their own; their place is what a field hangs from.
        <div
          key={index}
          data-part={index}
          className="relative"
          style={{ minHeight: labelHeight(part, document.fields, index) }}
        >
          {onBodyChange ? (
            <EditablePart
              part={part}
              onChange={(text) =>
                onBodyChange(
                  contractBody(parts.map((item, at) => (at === index ? { ...item, text } : item))),
                )
              }
            />
          ) : (
            <PartText part={part} />
          )}
          {/* A field's x is from the page's edge, not the text's. */}
          <div className="absolute top-0" style={{ left: -PAGE_PADDING }}>
            {inPart(index, index === parts.length - 1)}
          </div>
        </div>
      ))}
    </div>
  )
}

/** A line of labels ("SIGNATURE:") keeps room for the fields under them. */
function labelHeight(
  part: ContractPart,
  fields: ReadonlyArray<ContractField>,
  index: number,
): number | undefined {
  if (!/:\s*(\t|$)/.test(part.text)) return undefined
  const ends = fields
    .filter((field) => field.part === index)
    // A signature is taller once it's there to be signed.
    .map((field) => field.y + (field.kind === 'signature' ? 42 : field.height))
  return ends.length ? Math.max(...ends) : undefined
}

const WORDS = '[tab-size:328px] break-words whitespace-pre-wrap text-text-primary'

function PartText({ part }: { part: ContractPart }): ReactElement {
  const Tag = part.kind === 'title' ? 'h1' : part.kind === 'heading' ? 'h2' : 'p'
  return <Tag className={`${WORDS} ${PART_TEXT[part.kind]}`}>{part.text}</Tag>
}

/** A paragraph that can be typed in, as tall as its words: the copy behind it holds the height. */
function EditablePart({
  part,
  onChange,
}: {
  part: ContractPart
  onChange: (text: string) => void
}): ReactElement {
  const text = `${WORDS} ${PART_TEXT[part.kind]}`
  return (
    <div className="grid *:col-start-1 *:row-start-1">
      <div aria-hidden="true" className={`invisible ${text}`}>
        {`${part.text} `}
      </div>
      <textarea
        aria-label={part.kind === 'text' ? 'Paragraph' : 'Heading'}
        value={part.text}
        rows={1}
        // A blank line would start a new paragraph and move the fields under it.
        onChange={(event) => onChange(event.target.value.replace(/\n{2,}/g, '\n'))}
        className={`resize-none overflow-hidden bg-transparent outline-none ${text}`}
      />
    </div>
  )
}

/** An uploaded contract's pages, drawn from its PDF. Each is a part for fields to hang from. */
function PdfSheets({
  url,
  title,
  children,
}: {
  url: string
  title: string
  children: (page: number, last: boolean) => ReactNode
}): ReactElement {
  const [loaded, setLoaded] = useState<{ url: string; pdf: PDFDocumentProxy | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load(): Promise<PDFDocumentProxy> {
      const [response, pdfjs] = await Promise.all([fetch(url), import('pdfjs-dist')])
      if (!response.ok) throw new Error('The file could not be fetched')
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString()
      return pdfjs.getDocument({ data: await response.arrayBuffer() }).promise
    }
    load().then(
      (pdf) => {
        if (!cancelled) setLoaded({ url, pdf })
      },
      () => {
        if (!cancelled) setLoaded({ url, pdf: null })
      },
    )
    return () => {
      cancelled = true
    }
  }, [url])

  if (loaded?.url !== url) return <Skeleton className="h-[1131px] w-full" />
  const { pdf } = loaded
  if (!pdf) {
    // Not in Figma.
    return (
      <p role="alert" className={`${SHEET} p-[77px] text-body-s text-text-secondary`}>
        We couldn’t show this file. Download it to read it.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-[8px]">
      {Array.from({ length: pdf.numPages }, (_, page) => (
        // A PDF's page is white in dark mode too, so what's on it keeps the light colours. Not in Figma.
        <div key={page} data-part={page} data-theme="light" className={SHEET}>
          <PdfPage pdf={pdf} number={page + 1} label={`${title}, page ${page + 1}`} />
          <div className="absolute top-0 left-0">{children(page, page === pdf.numPages - 1)}</div>
        </div>
      ))}
    </div>
  )
}

function PdfPage({
  pdf,
  number,
  label,
}: {
  pdf: PDFDocumentProxy
  number: number
  label: string
}): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let cancelled = false
    let task: { cancel: () => void } | undefined
    void pdf.getPage(number).then((page) => {
      const target = canvas.current
      const context = target?.getContext('2d')
      if (cancelled || !target || !context) return
      const scale = (798 / page.getViewport({ scale: 1 }).width) * (window.devicePixelRatio || 1)
      const viewport = page.getViewport({ scale })
      target.width = viewport.width
      target.height = viewport.height
      const drawing = page.render({ canvasContext: context, viewport })
      task = drawing
      // Cancelled when the page goes away; nothing to say then.
      drawing.promise.catch(() => undefined)
    })
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [pdf, number])

  // A4 until it's drawn, so the pages under it don't jump.
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      width={210}
      height={297}
      className="block w-full"
    />
  )
}

export { ContractDocumentView }
