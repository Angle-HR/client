'use client'

import { Avatar } from '../avatar/avatar'
import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'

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

/** The file's company image as an Avatar (images: a blue photo icon, not in Figma). */
function FileGlyph({
  type,
  size,
  border = false,
}: {
  type: FileFormat
  size: 14 | 20 | 24
  border?: boolean
}) {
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
  return (
    <Avatar
      type={border ? 'image-border' : 'image'}
      size={size}
      circular={false}
      src={GLYPH_SRC[glyphFor[type]]}
      alt=""
    />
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
        <FileGlyph type={fileType} size={14} border />
        <span className="min-w-0 flex-1 truncate-cap text-body-s text-trim-cap text-text-secondary">
          {fileName}
        </span>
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
          <IconButton
            variant="light-w-hover"
            size="sm"
            icon={<MaskIcon src="/dashboard/icons/x-mark-solid.svg" size={14} />}
            aria-label={`Remove ${fileName}`}
            onClick={onRemove}
          />
        </span>
      </div>
    )

  const value = state === 'success' ? 100 : Math.min(100, Math.max(0, progress))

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
          <span className="truncate-cap text-body-s font-medium text-trim-cap text-text-secondary">
            {fileName}
          </span>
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
