'use client'

import { useEffect, useRef, useState, type ReactElement } from 'react'

import { Skeleton } from '@/components/ui/skeleton'

interface PdfPagesProps {
  /** The PDF's bytes, fetched by the caller. */
  data: ArrayBuffer
  title: string
}

/**
 * Each page as Figma draws the resume (10670:729599): square corners, a
 * 0.73px border/Transparent/light line inside and a 0 0.5 1 shadow at 8%
 * black (not a token in Figma). The line is an inset shadow over the canvas,
 * as browsers round thin borders to whole pixels.
 */
const PAGE_CLASS =
  'relative shadow-[0_0.5px_1px_0_rgb(0_0_0/0.08)] after:pointer-events-none after:absolute after:inset-0 after:shadow-[inset_0_0_0_0.73px_var(--color-border-transparent-light)]'

/** Not in Figma: an A4 page's room while the resume loads, so what's under it doesn't jump. */
function ResumePlaceholder(): ReactElement {
  return <Skeleton className="aspect-[210/297] w-full" />
}

/**
 * Draws every page of a PDF onto canvases, the full width of the box. The
 * browser's own PDF viewer is not used, so no toolbar or thumbnails show in
 * any browser, as the design draws the resume.
 */
function PdfPages({ data, title }: PdfPagesProps): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null)
  // The first page is on screen, or the file couldn't be drawn.
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let cancelled = false

    async function draw(target: HTMLDivElement): Promise<void> {
      const pdfjs = await import('pdfjs-dist')
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString()
      // pdf.js takes ownership of the buffer it is given, so it gets a copy.
      const document = await pdfjs.getDocument({ data: data.slice(0) }).promise
      const width = target.clientWidth
      const ratio = window.devicePixelRatio || 1
      target.replaceChildren()
      for (let number = 1; number <= document.numPages; number += 1) {
        if (cancelled) return
        const page = await document.getPage(number)
        const viewport = page.getViewport({
          scale: (width / page.getViewport({ scale: 1 }).width) * ratio,
        })
        const canvas = window.document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        canvas.style.width = '100%'
        canvas.className = 'block'
        canvas.setAttribute('aria-label', `${title}, page ${number}`)
        const sheet = window.document.createElement('div')
        sheet.className = PAGE_CLASS
        sheet.appendChild(canvas)
        // Drawn before it's shown, so a page never appears blank first.
        const context = canvas.getContext('2d')
        if (context) await page.render({ canvasContext: context, viewport }).promise
        if (cancelled) return
        target.appendChild(sheet)
        setSettled(true)
      }
    }

    void draw(container).catch(() => {
      if (!cancelled) setSettled(true)
    })
    return () => {
      cancelled = true
    }
  }, [data, title])

  return (
    <>
      <div
        ref={containerRef}
        role="document"
        aria-label={title}
        // Not in Figma, which draws one page: pages are 8px apart. The panel
        // scrolls, so the resume has no scroll of its own.
        className="flex w-full flex-col gap-[8px]"
      />
      {settled ? null : <ResumePlaceholder />}
    </>
  )
}

export { PdfPages, ResumePlaceholder }
export type { PdfPagesProps }
