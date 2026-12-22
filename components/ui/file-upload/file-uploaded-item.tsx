'use client'

import { Avatar } from '../avatar/avatar'
import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { graphemes } from '../shared/graphemes'
import { showFullTextIfTruncated } from '../shared/overflow-title'

import { GLYPH_SRC, type FileFormat } from './file-type-item'
import { ProgressBar, type ProgressBarState } from './progress-bar'
import { StatusText, type StatusTextState } from './status-text'

type FileUploadedItemState = 'loading' | 'success' | 'error' | 'completed'

interface FileUploadedItemProps {
  fileName: string
  fileType: FileFormat
  state?: FileUploadedItemState
  /** 0–100, while loading (and how far it got, on error). */
  progress?: number
  /** Loading/success/error: a card. Completed: a grey chip that hugs the name. */
  wrapped?: boolean
  onRemove?: () => void
  /** Completed only. False leaves out the ✕, as on a posted note (Figma 12472:131510). */
  removable?: boolean
  onRetry?: () => void
  /** Completed only. Shows the download button (not in Figma without it). */
  onDownload?: () => void
  className?: string
}

const statusFor: Record<Exclude<FileUploadedItemState, 'completed'>, StatusTextState> = {
  loading: 'neutral',
  success: 'success',
  error: 'error',
}

const barFor: Record<Exclude<FileUploadedItemState, 'completed'>, ProgressBarState> = {
  loading: 'neutral',
  success: 'success',
  error: 'error',
}

/** Figma uses Excel's image for CSV files. */
const glyphFor: Record<Exclude<FileFormat, 'image'>, keyof typeof GLYPH_SRC> = {
  word: 'word',
  pdf: 'pdf',
  excel: 'excel',
  csv: 'excel',
  json: 'json',
}

/**
 * The file's company image as an Avatar (images: a blue photo icon, not in
 * Figma). At 14px, PDF's red tile has 3px corners and a stroke; the others
 * have no tile, so no stroke either (Figma 10670:733183).
 */
function FileGlyph({ type, size }: { type: FileFormat; size: 14 | 20 | 24 }) {
  if (type === 'image')
    return (
      <Avatar
        type="icon"
        colour="blue"
        size={size}
        circular={false}
        icon={<MaskIcon src="/dashboard/icons/photo-solid.svg" size={size === 14 ? 10 : 14} />}
      />
    )
  const tile = size === 14 && type === 'pdf'
  return (
    <Avatar
      type={tile ? 'image-border' : 'image'}
      size={size}
      circular={false}
      // Avatar's own 14px image with a stroke is square-cornered.
      className={tile ? '[&>*]:rounded-[3px]!' : ''}
      src={GLYPH_SRC[glyphFor[type]]}
      alt=""
    />
  )
}

/**
 * Not in Figma: a long file name is shortened in the middle, so its end and
 * extension stay visible ("Quarterly-payr…nal-v2.pdf"), and hovering shows the
 * whole name. The end is the extension plus the 6 characters before it.
 */
function FileName({ name, className }: { name: string; className: string }) {
  const chars = graphemes(name)
  const dot = name.lastIndexOf('.')
  const extension = dot > 0 ? graphemes(name.slice(dot)).length : 0
  const split = Math.max(0, chars.length - Math.max(extension + 6, 8))
  return (
    <span
      className={`flex min-w-0 whitespace-nowrap ${className}`}
      onPointerEnter={showFullTextIfTruncated}
    >
      <span data-truncates className="truncate-cap text-trim-cap">
        {chars.slice(0, split).join('')}
      </span>
      <span className="shrink-0 text-trim-cap">{chars.slice(split).join('')}</span>
    </span>
  )
}

/**
 * Figma's FileUploadedItem (4927:10639): a file being uploaded (with its
 * status and progress), or an uploaded one (Completed: a 24px list item).
 */
function FileUploadedItem({
  fileName,
  fileType,
  state = 'loading',
  progress = 0,
  wrapped = false,
  onRemove,
  removable = true,
  onRetry,
  onDownload,
  className = '',
}: FileUploadedItemProps) {
  if (state === 'completed')
    return (
      <div
        role="listitem"
        data-state="completed"
        className={`flex h-[24px] min-w-0 items-center gap-[8px] rounded-sm-7 pr-[1px] pl-[6px] ${wrapped ? 'w-fit max-w-full bg-bg-transparent-light' : 'w-full'} ${className}`}
      >
        <FileGlyph type={fileType} size={14} />
        <FileName name={fileName} className="flex-1 text-body-s text-text-secondary" />
        <span className="inline-flex shrink-0 items-center gap-[2px]">
          {onDownload ? (
            <IconButton
              variant="light-w-hover"
              size="sm"
              icon={<MaskIcon src="/dashboard/icons/arrow-down-tray-solid.svg" size={14} />}
              aria-label={`Download ${fileName}`}
              onClick={onDownload}
            />
          ) : null}
          {removable ? (
            <IconButton
              variant="light-w-hover"
              size="sm"
              icon={<MaskIcon src="/dashboard/icons/x-mark-solid.svg" size={14} />}
              aria-label={`Remove ${fileName}`}
              onClick={onRemove}
            />
          ) : null}
        </span>
      </div>
    )

  const value =
    state === 'success' ? 100 : Number.isNaN(progress) ? 0 : Math.min(100, Math.max(0, progress))

  return (
    <div
      role="listitem"
      data-state={state}
      className={`flex w-full min-w-0 flex-col ${
        wrapped
          ? 'gap-[12px] rounded-lg-12 bg-bg-secondary pt-[12px] pr-[6px] pb-[12px] pl-[12px] shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium)]'
          : 'gap-[6px]'
      } ${className}`}
    >
      <div className="flex w-full items-center gap-[8px]">
        {wrapped ? (
          <FileGlyph type={fileType} size={24} />
        ) : (
          <span className="inline-flex size-[32px] shrink-0 items-center justify-center rounded-sm-7 bg-bg-transparent-light p-[6px]">
            <FileGlyph type={fileType} size={20} />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-[8px]">
          <FileName name={fileName} className="text-body-s font-medium text-text-secondary" />
          <StatusText
            state={statusFor[state]}
            progress={value}
            onRetry={onRetry}
            retryLabel={`Retry upload of ${fileName}`}
          />
        </span>
        <IconButton
          variant="tertiary"
          size="sm"
          icon={<MaskIcon src="/dashboard/icons/x-mark-solid.svg" size={14} />}
          aria-label={`Remove ${fileName}`}
          onClick={onRemove}
        />
      </div>
      <div
        role="progressbar"
        aria-label={`${fileName} upload`}
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={100}
        className={wrapped ? 'pr-[6px]' : ''}
      >
        <ProgressBar progress={value} state={barFor[state]} />
      </div>
    </div>
  )
}

export { FileGlyph, FileUploadedItem }
export type { FileUploadedItemProps, FileUploadedItemState }
