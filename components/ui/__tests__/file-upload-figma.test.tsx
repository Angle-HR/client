import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { FileDropzoneText } from '../file-upload/file-dropzone-text'
import { FileTypeItem } from '../file-upload/file-type-item'
import { FileTypes } from '../file-upload/file-types'
import { FileUpload } from '../file-upload/file-upload'
import {
  DROPZONE_TEXT,
  FILE_TYPES,
  FILE_UPLOAD,
  IMAGE_UPLOAD,
  PROGRESS_BAR,
  STATUS_TEXT,
  UPLOADED_ITEM,
} from '../file-upload/file-upload.figma'
import { FileUploadedItem } from '../file-upload/file-uploaded-item'
import { ImageUpload } from '../file-upload/image-upload'
import { ProgressBar } from '../file-upload/progress-bar'
import { StatusText } from '../file-upload/status-text'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)
const FILES = [
  { id: '1', name: 'Resume.pdf', type: 'pdf' as const },
  { id: '2', name: 'jobs.json', type: 'json' as const },
]

describe('ProgressBar matches Figma (4925:10580)', () => {
  it(`a ${PROGRESS_BAR.height}px rounded ${PROGRESS_BAR.track.bg} track with a ${PROGRESS_BAR.track.strokeWidth}px inside stroke`, () => {
    const { container } = render(<ProgressBar progress={44} />)
    const track = container.firstElementChild!
    expect(classes(track)).toEqual(
      expect.arrayContaining([
        'h-[2px]',
        'rounded-full',
        `bg-${PROGRESS_BAR.track.bg}`,
        `shadow-[inset_0_0_0_0.2px_var(--color-${PROGRESS_BAR.track.stroke})]`,
      ]),
    )
    expect((track.firstElementChild as HTMLElement).style.width).toBe('44%')
  })

  for (const state of ['neutral', 'success', 'error'] as const)
    it(`${state}: ${PROGRESS_BAR.fill[state]}`, () => {
      const { container } = render(<ProgressBar progress={50} state={state} />)
      expect(classes(container.firstElementChild!.firstElementChild!)).toContain(
        `bg-${PROGRESS_BAR.fill[state]}`,
      )
    })
})

describe('StatusText matches Figma (4925:10630)', () => {
  it(`Caption/S trimmed, ${STATUS_TEXT.gap}px apart: "${STATUS_TEXT.neutral.label} · 42%", the value in ${STATUS_TEXT.value}`, () => {
    const { container } = render(<StatusText progress={42} />)
    const row = container.firstElementChild!
    expect(classes(row)).toEqual(
      // Each part is a flex item, so each is trimmed to the cap height too.
      expect.arrayContaining(['gap-[2px]', 'text-caption-s', 'text-trim-cap', '*:text-trim-cap']),
    )
    expect(row).toHaveTextContent(`${STATUS_TEXT.neutral.label}·42%`)
    expect(classes(screen.getByText('42%'))).toContain(`text-${STATUS_TEXT.value}`)
    expect(classes(screen.getByText(STATUS_TEXT.neutral.label))).toContain(
      `text-${STATUS_TEXT.neutral.colour}`,
    )
  })

  it(`error: "${STATUS_TEXT.error.label}" and its dot in ${STATUS_TEXT.error.colour}, then a 10px "${STATUS_TEXT.error.retry}" text button`, () => {
    const onRetry = vi.fn()
    render(<StatusText state="error" onRetry={onRetry} retryLabel="Retry upload of a.pdf" />)
    expect(classes(screen.getByText(STATUS_TEXT.error.label))).toContain('text-text-error')
    expect(classes(screen.getByText('·'))).toContain('text-text-error')
    const retry = screen.getByRole('button', { name: 'Retry upload of a.pdf' })
    expect(classes(retry)).toContain('text-caption-s')
    expect(retry).toHaveTextContent(STATUS_TEXT.error.retry)
    fireEvent.click(retry)
    expect(onRetry).toHaveBeenCalled()
  })
})

describe('FileTypeItem and FileType(s) match Figma (4935:41810, 4937:48058)', () => {
  it('a 39.6 × 55.8 themed paper tile, 4.5px corners, 0.45px stroke and shadow', () => {
    const { container } = render(<FileTypeItem type="pdf" />)
    const tile = container.firstElementChild!
    expect(classes(tile)).toEqual(
      expect.arrayContaining([
        'h-[55.8px]',
        'w-[39.6px]',
        'rounded-[4.5px]',
        'bg-bg-secondary',
        'shadow-[inset_0_0_0_0.45px_var(--color-border-transparent-medium),0_0.45px_0.9px_rgb(0_0_0/0.08)]',
      ]),
    )
    expect(tile.querySelector('img')).toHaveAttribute('src', '/icons/file-types/glyph-pdf.svg')
  })

  it('CSV and JSON carry a green or aqua label instead of an image', () => {
    render(
      <>
        <FileTypeItem type="csv" />
        <FileTypeItem type="json" />
      </>,
    )
    expect(classes(screen.getByText('CSV'))).toContain('bg-green-4')
    expect(classes(screen.getByText('JSON'))).toContain('bg-aqua-4')
  })

  for (const variant of ['image', 'document', 'spreadsheet'] as const)
    it(`${variant}: ${FILE_TYPES[variant].length} tiles at Figma's positions and angles`, () => {
      const { container } = render(<FileTypes fileTypes={variant} />)
      const frame = container.firstElementChild!
      expect(classes(frame)).toEqual(expect.arrayContaining(['h-[70px]', 'w-[138px]', 'mx-auto']))
      const tiles = [...frame.querySelectorAll<HTMLElement>('[data-file-type]')]
      expect(tiles.map((t) => t.dataset.fileType)).toEqual(FILE_TYPES[variant].map((t) => t.type))
      tiles.forEach((tile, i) => {
        const spec = FILE_TYPES[variant][i]!
        expect(tile.style.left).toBe(`${spec.x}px`)
        expect(tile.style.top).toBe(`${spec.y}px`)
        expect(tile.style.transform).toBe(spec.rotation ? `rotate(${-spec.rotation}deg)` : '')
        expect(classes(tile)).toEqual(expect.arrayContaining(['origin-top-left', 'absolute!']))
      })
    })
})

describe('FileDropzoneText matches Figma (4937:47369)', () => {
  it(`a 24px tertiary blue "${DROPZONE_TEXT.attach.label}" with a paper clip, ${DROPZONE_TEXT.row.gap}px from Body/xS; the hint ${DROPZONE_TEXT.hint.gap}px apart, ${DROPZONE_TEXT.gap}px below`, () => {
    const { container } = render(<FileDropzoneText formats={['DOCX', 'PDF']} maxSizeMb={5} />)
    expect(classes(container.firstElementChild!)).toContain('gap-[10px]')
    const attach = screen.getByRole('button', { name: DROPZONE_TEXT.attach.label })
    expect(classes(attach)).toContain('h-[24px]')
    expect(attach.innerHTML).toContain(DROPZONE_TEXT.attach.icon)
    expect(classes(attach.parentElement!)).toContain('gap-[2px]')
    const main = screen.getByText(DROPZONE_TEXT.main.text)
    expect(classes(main)).toEqual(
      expect.arrayContaining([
        'text-body-xs',
        'text-trim-cap',
        `text-${DROPZONE_TEXT.main.colour}`,
      ]),
    )
    const hint = screen.getByText('DOCX, PDF').parentElement!.parentElement!
    expect(hint).toHaveTextContent('DOCX, PDF·Max 5 MB')
    expect(classes(hint)).toEqual(
      expect.arrayContaining(['gap-[3px]', 'text-caption-s', `text-${DROPZONE_TEXT.hint.colour}`]),
    )
    // Figma trims the hint to cap height (7px): each part carries the trim, as
    // the line's own trim doesn't reach its flex items.
    expect(classes(screen.getByText('DOCX, PDF'))).toContain('text-trim-cap')
    expect(classes(screen.getByText('Max 5 MB'))).toContain('text-trim-cap')
  })

  it('live: a secondary Attach, 6px from the text; error: the message in red, announced', () => {
    render(<FileDropzoneText live state="error" />)
    const attach = screen.getByRole('button', { name: 'Attach' })
    expect(classes(attach.parentElement!)).toContain('gap-[6px]')
    expect(screen.getByRole('alert')).toHaveTextContent(DROPZONE_TEXT.error.text)
    expect(classes(screen.getByRole('alert'))).toContain('text-text-error')
  })
})

describe('FileUploadedItem file names (not in Figma)', () => {
  it('shorten in the middle: the start truncates, the extension and 6 characters before it stay', () => {
    const { container } = render(
      <FileUploadedItem fileName="Quarterly-payroll-report-final-v2.pdf" fileType="pdf" />,
    )
    const head = container.querySelector('[data-truncates]')!
    expect(head.textContent).toBe('Quarterly-payroll-report-fi')
    expect(classes(head)).toContain('truncate-cap')
    expect(head.nextElementSibling!.textContent).toBe('nal-v2.pdf')
    expect(classes(head.nextElementSibling!)).toContain('shrink-0')
  })

  it('keep whole characters at the split', () => {
    const { container } = render(
      <FileUploadedItem fileName="🦊🦊🦊🦊🦊🦊🦊.png" fileType="image" />,
    )
    const tail = container.querySelector('[data-truncates]')!.nextElementSibling!
    expect(tail.textContent).toBe('🦊🦊🦊🦊🦊🦊.png')
  })
})

describe('FileUploadedItem matches Figma (4927:10639)', () => {
  it('loading: a 32px image container, the name (Body/S Medium), the status and a tertiary remove; the bar 6px below', () => {
    const onRemove = vi.fn()
    const { container } = render(
      <FileUploadedItem fileName="Resume.pdf" fileType="pdf" progress={42} onRemove={onRemove} />,
    )
    const item = container.firstElementChild!
    expect(classes(item)).toContain(`gap-[${UPLOADED_ITEM.progress.gap}px]`)
    const wrap = item.querySelector('.size-\\[32px\\]')!
    expect(classes(wrap)).toEqual(
      expect.arrayContaining([
        'rounded-sm-7',
        'p-[6px]',
        `bg-${UPLOADED_ITEM.progress.imageContainer.bg}`,
      ]),
    )
    // The name is split so it shortens in the middle (not in Figma): the start
    // truncates, the end and extension stay.
    const name = container.querySelector('[data-truncates]')!.parentElement!
    expect(name).toHaveTextContent('Resume.pdf')
    expect(classes(name)).toEqual(
      expect.arrayContaining(['text-body-s', 'font-medium', 'text-text-secondary']),
    )
    expect(name.parentElement).toHaveClass('gap-[8px]')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '42')
    fireEvent.click(screen.getByRole('button', { name: 'Remove Resume.pdf' }))
    expect(onRemove).toHaveBeenCalled()
  })

  it(`wrapped: a ${UPLOADED_ITEM.wrapped.bg} card, ${UPLOADED_ITEM.wrapped.borderWidth}px stroke, ${UPLOADED_ITEM.wrapped.radius}px corners, padding 12/6/12/12, the bar 6px short`, () => {
    const { container } = render(
      <FileUploadedItem fileName="a.pdf" fileType="pdf" state="success" wrapped />,
    )
    expect(classes(container.firstElementChild!)).toEqual(
      expect.arrayContaining([
        'gap-[12px]',
        'rounded-lg-12',
        `bg-${UPLOADED_ITEM.wrapped.bg}`,
        'pt-[12px]',
        'pr-[6px]',
        'pb-[12px]',
        'pl-[12px]',
        `shadow-[inset_0_0_0_0.5px_var(--color-${UPLOADED_ITEM.wrapped.border})]`,
      ]),
    )
    expect(screen.getByRole('progressbar')).toHaveClass('pr-[6px]')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  })

  it('completed: a 24px row, 6px/1px in, the 14px image, Body/S Regular, light-w-hover download and remove', () => {
    const { container } = render(
      <FileUploadedItem
        fileName="work.csv"
        fileType="csv"
        state="completed"
        wrapped
        onDownload={() => {}}
      />,
    )
    const row = container.firstElementChild!
    expect(classes(row)).toEqual(
      expect.arrayContaining([
        'h-[24px]',
        'gap-[8px]',
        'pl-[6px]',
        'pr-[1px]',
        'rounded-sm-7',
        `bg-${UPLOADED_ITEM.completed.wrappedBg}`,
        'w-fit',
      ]),
    )
    const name = row.querySelector('[data-truncates]')!.parentElement!
    expect(name).toHaveTextContent('work.csv')
    expect(classes(name)).toEqual(expect.arrayContaining(['text-body-s', 'text-text-secondary']))
    expect(classes(name)).not.toContain('font-medium')
    // CSV files use Excel's image.
    expect(row.querySelector('img')).toHaveAttribute('src', '/icons/file-types/glyph-excel.svg')
    expect(screen.getByRole('button', { name: 'Download work.csv' }).innerHTML).toContain(
      'arrow-down-tray',
    )
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('completed: only the PDF tile has rounded corners and a stroke', () => {
    const icon = (fileType: 'pdf' | 'word') =>
      render(<FileUploadedItem fileName="a" fileType={fileType} state="completed" />).container
        .firstElementChild!.firstElementChild!
    const { radius } = UPLOADED_ITEM.completed.pdfImage
    expect(classes(icon('pdf'))).toContain(`[&>*]:rounded-[${radius}px]!`)
    expect(icon('pdf').innerHTML).toContain('border-avatar-image')
    expect(icon('word').innerHTML).not.toContain('border-avatar-image')
  })

  it('completed, not wrapped: full width with no fill; no download button without onDownload', () => {
    const { container } = render(
      <FileUploadedItem fileName="a.pdf" fileType="pdf" state="completed" />,
    )
    expect(classes(container.firstElementChild!)).toContain('w-full')
    expect(classes(container.firstElementChild!)).not.toContain('bg-bg-transparent-light')
    expect(screen.queryByRole('button', { name: /Download/ })).toBeNull()
  })
})

describe('FileUpload matches Figma (4944:11786)', () => {
  it(`Button: a ${FILE_UPLOAD.button.width}px primary "${FILE_UPLOAD.button.label}" with arrow-up-tray; label and helper ${FILE_UPLOAD.button.gap}px away`, () => {
    const { container } = render(<FileUpload size="button" label="CV" helperText="PDF only" />)
    const button = screen.getByRole('button', { name: FILE_UPLOAD.button.label })
    expect(classes(button)).toEqual(expect.arrayContaining(['w-[186px]', 'h-[32px]']))
    expect(button.innerHTML).toContain('arrow-up-tray-solid')
    expect(classes(container.firstElementChild!)).toContain(`gap-${FILE_UPLOAD.button.gap}`)
    expect(button).toHaveAccessibleDescription('PDF only')
  })

  it(`Small: a ${FILE_UPLOAD.small.size}px light box with the document icon; hover medium and no border; error in the helper`, () => {
    const { rerender } = render(<FileUpload size="small" label="CV" />)
    const box = screen.getByRole('button', { name: 'Upload CV' })
    expect(classes(box)).toEqual(
      expect.arrayContaining([
        'size-[72px]',
        'rounded-sm-8',
        'border',
        `bg-${FILE_UPLOAD.small.rest.bg}`,
        `border-${FILE_UPLOAD.small.rest.border}`,
        `hover:bg-${FILE_UPLOAD.small.hover.bg}`,
        'hover:border-transparent',
      ]),
    )
    expect(box.innerHTML).toContain(FILE_UPLOAD.small.icon.name)
    rerender(<FileUpload size="small" label="CV" errorText="Upload failed. Try again." />)
    expect(classes(screen.getByRole('button', { name: 'Upload CV' }))).toContain(
      `bg-${FILE_UPLOAD.small.error.bg}`,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Upload failed. Try again.')
  })

  it(`Medium: 300 × ${FILE_UPLOAD.medium.height}, "${FILE_UPLOAD.medium.main.text}" over "Max 5 MB"; error lists the formats in red`, () => {
    const { rerender } = render(<FileUpload size="medium" maxSizeMb={5} fileType="document" />)
    const box = screen.getByRole('button', { name: 'Upload a file' })
    expect(classes(box)).toEqual(
      expect.arrayContaining(['h-[90px]', 'max-w-[300px]', 'gap-[14px]']),
    )
    expect(box).toHaveTextContent(`${FILE_UPLOAD.medium.main.text}Max 5 MB`)
    rerender(
      <FileUpload size="medium" maxSizeMb={5} fileType="document" errorText="Upload failed" />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Upload failed')
    expect(screen.getByText('Use DOCX, DOTX or PDF · Max 5 MB')).toHaveClass('text-text-error')
  })

  it('fill: Medium and Large stretch to their container instead of stopping at 300px', () => {
    const { container, rerender } = render(<FileUpload size="large" fileType="document" fill />)
    const large = container.querySelector('rect')!.closest('svg')!.parentElement!
    expect(classes(large)).toContain('w-full')
    expect(classes(large)).not.toContain('max-w-[300px]')
    rerender(<FileUpload size="medium" fileType="document" fill />)
    const medium = screen.getByRole('button', { name: 'Upload a file' })
    expect(classes(medium)).not.toContain('max-w-[300px]')
    rerender(<FileUpload size="large" fileType="document" />)
    expect(classes(container.querySelector('rect')!.closest('svg')!.parentElement!)).toContain(
      'max-w-[300px]',
    )
  })

  it('Large: a 2-2 dashed box, 24/12 padding, the Word and PDF tiles 14px above the dropzone text', () => {
    const { container } = render(<FileUpload size="large" fileType="document" maxSizeMb={5} />)
    const rect = container.querySelector('rect')!
    expect(rect).toHaveAttribute('stroke-dasharray', '2 2')
    expect(rect).toHaveClass('stroke-border-transparent-medium')
    const box = rect.closest('svg')!.parentElement!
    expect(classes(box)).toEqual(
      expect.arrayContaining([
        'px-[12px]',
        'py-[24px]',
        'gap-[14px]',
        'hover:bg-bg-transparent-lighter',
      ]),
    )
    expect(
      [...box.querySelectorAll<HTMLElement>('[data-file-type]')].map((t) => t.dataset.fileType),
    ).toEqual(['word', 'pdf'])
    expect(box).toHaveTextContent('DOCX, DOTX, PDF·Max 5 MB')
  })

  it('Large error: the dashes turn red and the message replaces the main text', () => {
    const { container } = render(<FileUpload size="large" errorText="Upload failed. Try again." />)
    expect(container.querySelector('rect')).toHaveClass('stroke-border-input-error')
    expect(screen.getByRole('alert')).toHaveTextContent('Upload failed. Try again.')
  })

  it('picking or dropping files calls onFilesSelected', () => {
    const onFilesSelected = vi.fn()
    const { container } = render(<FileUpload size="medium" onFilesSelected={onFilesSelected} />)
    const file = new File(['x'], 'a.pdf')
    fireEvent.drop(screen.getByRole('button', { name: 'Upload a file' }), {
      dataTransfer: { files: [file] },
    })
    expect(onFilesSelected).toHaveBeenLastCalledWith([file])
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } })
    expect(onFilesSelected).toHaveBeenCalledTimes(2)
  })

  it(`Uploaded-List: hugging items ${FILE_UPLOAD.uploaded.list.gap}px apart, then "${FILE_UPLOAD.uploaded.add.label}" and "${FILE_UPLOAD.uploaded.add.text}"`, () => {
    render(<FileUpload files={FILES} />)
    const list = screen.getByRole('list')
    expect(classes(list)).toContain('gap-[2px]')
    expect(screen.getAllByRole('listitem').map((i) => classes(i).includes('w-fit'))).toEqual([
      true,
      true,
    ])
    const add = screen.getByRole('button', { name: 'Add' })
    expect(classes(add)).toContain('h-[24px]')
    expect(add.innerHTML).toContain('plus-solid')
    expect(classes(add.parentElement!)).toEqual(expect.arrayContaining(['gap-[6px]', 'py-[7px]']))
    expect(add.parentElement).toHaveTextContent(FILE_UPLOAD.uploaded.add.text)
  })

  it('Uploaded-List-Plain: full-width items with 0.5px dividers, 16px above Add', () => {
    const { container } = render(<FileUpload files={FILES} uploadedLayout="list-plain" />)
    expect(screen.getAllByRole('listitem').every((i) => classes(i).includes('w-full'))).toBe(true)
    expect(container.querySelectorAll('.border-t-\\[0\\.5px\\]')).toHaveLength(2)
    expect(classes(screen.getByRole('list').parentElement!)).toContain('gap-[16px]')
  })

  it('Single and Grid, wrapped: a lighter box with 6/16/6/6 padding; Grid wraps 4px apart; no Add', () => {
    const { rerender } = render(<FileUpload files={FILES} uploadedLayout="single" wrapped />)
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    const box = screen.getByRole('list').parentElement!
    expect(classes(box)).toEqual(
      expect.arrayContaining([
        'border',
        'bg-bg-transparent-lighter',
        'py-[5px]',
        'pr-[15px]',
        'pl-[5px]',
      ]),
    )
    rerender(<FileUpload files={FILES} uploadedLayout="grid" />)
    expect(classes(screen.getByRole('list'))).toEqual(
      expect.arrayContaining(['flex-wrap', 'gap-[4px]']),
    )
    expect(screen.queryByRole('button', { name: 'Add' })).toBeNull()
  })

  it('a file still uploading shows its progress', () => {
    render(
      <FileUpload
        files={[{ id: '1', name: 'a.pdf', type: 'pdf', state: 'loading', progress: 30 }]}
      />,
    )
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30')
  })
})

describe('ImageUpload matches Figma (4939:50113)', () => {
  it(`Button "${IMAGE_UPLOAD.button.label}" ${IMAGE_UPLOAD.button.gap}px from its label; Small and Medium use photo-upload`, () => {
    const { container, rerender } = render(<ImageUpload size="button" label="Logo" />)
    expect(screen.getByRole('button', { name: IMAGE_UPLOAD.button.label })).toBeInTheDocument()
    expect(classes(container.firstElementChild!)).toContain(`gap-${IMAGE_UPLOAD.button.gap}`)
    rerender(<ImageUpload size="small" label="Logo" />)
    expect(screen.getByRole('button', { name: 'Upload Logo' }).innerHTML).toContain(
      IMAGE_UPLOAD.icon.small,
    )
    rerender(<ImageUpload size="medium" label="Logo" />)
    expect(screen.getByRole('button', { name: 'Upload Logo' }).innerHTML).toContain(
      IMAGE_UPLOAD.icon.medium,
    )
  })

  it('Large: the image tile and "SVG, WebP, PNG, JPEG"', () => {
    const { container } = render(<ImageUpload size="large" maxSizeMb={5} />)
    expect(container.querySelector('[data-file-type="image"]')).not.toBeNull()
    expect(container).toHaveTextContent('SVG, WebP, PNG, JPEG·Max 5 MB')
  })

  it('uploaded: Small is a 44px image; Medium and Large a removable chip', () => {
    const onRemove = vi.fn()
    const { container, rerender } = render(
      <ImageUpload size="small" imageUrl="/a.png" imageName="a.png" onRemoveImage={onRemove} />,
    )
    expect(container.querySelector('img')).toHaveAttribute('src', '/a.png')
    expect(classes(container.querySelector('img')!.parentElement!).join(' ')).toMatch(
      /size-\[44px\]/,
    )
    rerender(
      <ImageUpload size="medium" imageUrl="/a.png" imageName="Lma.webp" onRemoveImage={onRemove} />,
    )
    expect(screen.getByText('Lma.webp')).toBeInTheDocument()
    expect(container.innerHTML).toContain('photo-solid')
    rerender(
      <ImageUpload size="large" imageUrl="/a.png" imageName="Jerry.png" onRemoveImage={onRemove} />,
    )
    expect(container.querySelector('img')).toHaveAttribute('src', '/a.png')
    fireEvent.click(screen.getByRole('button', { name: /Remove/ }))
    expect(onRemove).toHaveBeenCalled()
  })
})

describe('tokens', () => {
  it('every colour the spec names is mapped in globals.css', () => {
    const tokens = [
      PROGRESS_BAR.track.bg,
      PROGRESS_BAR.track.stroke,
      ...Object.values(PROGRESS_BAR.fill),
      STATUS_TEXT.value,
      STATUS_TEXT.error.colour,
      UPLOADED_ITEM.wrapped.bg,
      UPLOADED_ITEM.wrapped.border,
      FILE_UPLOAD.small.rest.bg,
      FILE_UPLOAD.small.hover.bg,
      FILE_UPLOAD.small.error.bg,
      FILE_UPLOAD.large.error.border,
      FILE_UPLOAD.large.hover.bg,
      DROPZONE_TEXT.hint.colour,
      'green-4',
      'aqua-4',
    ]
    for (const token of tokens) expect(globals, token).toContain(`--color-${token}:`)
  })
})

describe('FileUpload with files still uploading (not in Figma)', () => {
  const mixed = [
    { id: '1', name: 'Resume.pdf', type: 'pdf' as const },
    {
      id: '2',
      name: 'Portfolio.pdf',
      type: 'pdf' as const,
      state: 'loading' as const,
      progress: 60,
    },
    { id: '3', name: 'Notes.pdf', type: 'pdf' as const },
  ]

  it('List: finished rows first, 2px apart; uploading cards 8px below them and 8px apart', () => {
    render(<FileUpload files={mixed} />)
    const [done, busy] = screen.getAllByRole('list')
    expect(done).toHaveTextContent('Resume.pdfNotes.pdf')
    expect(classes(done!)).toContain('gap-[2px]')
    expect(busy).toHaveAccessibleName('Uploading')
    expect(classes(busy!)).toContain('gap-[8px]')
    expect(classes(done!.parentElement!)).toContain('gap-[8px]')
    // Uploading files are cards.
    expect(classes(screen.getByRole('progressbar').closest('[role=listitem]')!)).toContain(
      'rounded-lg-12',
    )
  })

  it('List plain: an uploading row is 6px clear of its dividers', () => {
    render(<FileUpload files={mixed} uploadedLayout="list-plain" />)
    expect(classes(screen.getByRole('progressbar').closest('[role=listitem]')!)).toContain(
      'py-[6px]',
    )
  })
})
