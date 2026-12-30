'use client'

import { useId, useRef, type ChangeEvent } from 'react'

import { HelperText } from '../input/helper-text'
import { LabelWrapper } from '../input/label-wrapper'

import { FILE_UPLOAD } from './file-upload.figma'
import { FileUploadedItem, type FileUploadedItemState } from './file-uploaded-item'
import { AddMore, UploadDropzone, type UploadSize } from './upload-dropzone'

import type { FileFormat } from './file-type-item'
import type { FileTypesVariant } from './file-types'

type FileUploadSize = UploadSize
type FileUploadedLayout = 'list' | 'single' | 'grid' | 'list-plain'
type FileUploadFileType = 'document' | 'spreadsheet' | 'all'

interface UploadedFile {
  id: string
  name: string
  type: FileFormat
  /** Completed (the default) is an uploaded file; the rest show progress. */
  state?: FileUploadedItemState
  progress?: number
}

interface FileUploadProps {
  label?: string
  /** Figma's Show Label 🏷️. Off, `label` still names the field for screen readers. */
  showLabel?: boolean
  helperText?: string
  /** Sets the error state. Small shows it in the helper; Medium and Large inside the field. */
  errorText?: string
  /** Figma's Type while empty. */
  size?: FileUploadSize
  /**
   * Medium and Large: the field stretches to fill its container, as Figma's
   * instances set to Fill do (the application form's File upload question).
   * Off, it stops at Figma's 300px. `narrow` fills only while the nearest
   * `@container` is a phone's width.
   */
  fill?: boolean | 'narrow'
  /** Figma's Type once there are files. */
  uploadedLayout?: FileUploadedLayout
  fileType?: FileUploadFileType
  /** Single and Grid: a box round the files. Files still uploading: cards. */
  wrapped?: boolean
  files?: UploadedFile[]
  /** Figma's "Add more upload ?": the Add button under List and List-Plain. */
  addMore?: boolean
  onFilesSelected?: (files: File[]) => void
  onRemoveFile?: (fileId: string) => void
  onRetryFile?: (fileId: string) => void
  onDownloadFile?: (fileId: string) => void
  accept?: string
  multiple?: boolean
  maxSizeMb?: number
  /** Figma's "Live on the website": Large's Attach is a Secondary button. */
  live?: boolean
  /**
   * Not in Figma, Large with one file: the box stays, reading Replace or drag
   * and drop, and the file shows under it with its remove button (the user's
   * call, 29–30 Dec, after Ashby's CV field).
   */
  replaceable?: boolean
  required?: boolean
  disabled?: boolean
  id?: string
  className?: string
}

const tilesFor: Record<FileUploadFileType, FileTypesVariant | undefined> = {
  document: 'document',
  spreadsheet: 'spreadsheet',
  all: undefined,
}

const formatsFor: Record<FileUploadFileType, readonly string[] | undefined> = {
  document: FILE_UPLOAD.formats.document,
  spreadsheet: FILE_UPLOAD.formats.spreadsheet,
  all: undefined,
}

const acceptFor: Record<FileUploadFileType, string | undefined> = {
  document: '.doc,.docx,.dotx,.pdf',
  spreadsheet: '.json,.csv,.xls,.xlsx',
  all: undefined,
}

/** Figma's File Upload (4944:11786). */
function FileUpload({
  label,
  showLabel = true,
  helperText,
  errorText,
  size = 'large',
  fill = false,
  uploadedLayout = 'list',
  fileType = 'all',
  wrapped = false,
  files = [],
  addMore = true,
  onFilesSelected,
  onRemoveFile,
  onRetryFile,
  onDownloadFile,
  accept,
  multiple = true,
  maxSizeMb,
  live = false,
  replaceable = false,
  required,
  disabled = false,
  id,
  className = '',
}: FileUploadProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const helperId = `${fieldId}-helper`
  const inputRef = useRef<HTMLInputElement>(null)
  const error = Boolean(errorText)
  const formats = formatsFor[fileType] ? [...formatsFor[fileType]] : undefined
  const select = (list: File[]) => {
    if (list.length) onFilesSelected?.(multiple ? list : list.slice(0, 1))
  }
  const open = () => {
    if (!disabled) inputRef.current?.click()
  }
  // Small puts the error in the helper; Medium and Large keep a grey helper.
  const helper = error && size === 'small' ? errorText : helperText
  const visible = uploadedLayout === 'single' ? files.slice(0, 1) : files

  const item = (file: UploadedFile, plain: boolean, className = '') => (
    <FileUploadedItem
      key={file.id}
      fileName={file.name}
      fileType={file.type}
      state={file.state ?? 'completed'}
      progress={file.progress}
      wrapped={(file.state ?? 'completed') === 'completed' ? !plain : wrapped}
      onRemove={() => onRemoveFile?.(file.id)}
      onRetry={() => onRetryFile?.(file.id)}
      onDownload={onDownloadFile ? () => onDownloadFile(file.id) : undefined}
      className={className}
    />
  )

  const add = addMore ? <AddMore onOpen={open} onDropFiles={select} disabled={disabled} /> : null
  const box = `flex rounded-sm-8 py-[6px] pr-[16px] ${wrapped ? 'border border-border-transparent-lighter bg-bg-transparent-lighter py-[5px] pr-[15px] pl-[5px]' : uploadedLayout === 'grid' ? 'pl-[2px]' : 'pl-0'}`

  const replacing = replaceable && size === 'large' && files.length > 0
  let body
  if (!files.length || replacing)
    body = (
      <UploadDropzone
        size={size}
        buttonLabel={FILE_UPLOAD.button.label}
        smallIcon={FILE_UPLOAD.small.icon.name}
        mediumIcon={FILE_UPLOAD.medium.icon.name}
        tiles={tilesFor[fileType]}
        formats={formats}
        maxSizeMb={maxSizeMb}
        error={error}
        errorMessage={size === 'small' ? undefined : errorText}
        controlLabel={label ? `Upload ${label}` : 'Upload a file'}
        describedBy={helper ? helperId : undefined}
        disabled={disabled}
        fill={fill}
        live={live}
        replacing={replacing}
        onOpen={open}
        onDropFiles={select}
      />
    )
  else if (uploadedLayout === 'list') {
    // Not in Figma: its lists only show finished files. Files still uploading
    // sit in their own group below, as Figma's uploading cards, so a 40px row
    // and its progress bar never squeeze in 2px from the 24px rows.
    const done = visible.filter((f) => (f.state ?? 'completed') === 'completed')
    const busy = visible.filter((f) => (f.state ?? 'completed') !== 'completed')
    body = (
      <div className="flex flex-col">
        <div className="flex flex-col gap-[8px]">
          {done.length > 0 && (
            <div role="list" className="flex flex-col items-start gap-[2px]">
              {done.map((file) => item(file, false))}
            </div>
          )}
          {busy.length > 0 && (
            <div role="list" aria-label="Uploading" className="flex flex-col gap-[8px]">
              {busy.map((file) => (
                <FileUploadedItem
                  key={file.id}
                  fileName={file.name}
                  fileType={file.type}
                  state={file.state}
                  progress={file.progress}
                  wrapped
                  onRemove={() => onRemoveFile?.(file.id)}
                  onRetry={() => onRetryFile?.(file.id)}
                />
              ))}
            </div>
          )}
        </div>
        {add}
      </div>
    )
  } else if (uploadedLayout === 'list-plain')
    body = (
      <div className="flex flex-col gap-[16px]">
        <div role="list" className="flex flex-col gap-[2px]">
          {visible.map((file) => (
            <div key={file.id} className="contents">
              {/* Not in Figma: an uploading row sits 6px clear of its dividers. */}
              {item(file, true, (file.state ?? 'completed') === 'completed' ? '' : 'py-[6px]')}
              <div
                aria-hidden="true"
                className="border-t-[0.5px] border-border-transparent-medium"
              />
            </div>
          ))}
        </div>
        {add}
      </div>
    )
  else
    body = (
      <div className={`${box} ${uploadedLayout === 'grid' ? 'w-full' : 'w-fit max-w-full'}`}>
        <div
          role="list"
          className={uploadedLayout === 'grid' ? 'flex flex-wrap gap-[4px]' : 'flex min-w-0'}
        >
          {visible.map((file) => item(file, false))}
        </div>
      </div>
    )

  // The box to replace it, then the file under it with its remove button.
  if (replacing)
    body = (
      <div className="flex flex-col gap-[8px]">
        {body}
        <div role="list" className="flex max-w-full min-w-0 flex-col items-start">
          {visible.slice(0, 1).map((file) => item(file, false))}
        </div>
      </div>
    )

  return (
    <div
      className={`flex flex-col ${size === 'button' && !files.length ? 'gap-8' : 'gap-6'} ${disabled ? 'opacity-40' : ''} ${className}`}
    >
      {showLabel && label ? (
        <LabelWrapper label={label} required={required} htmlFor={fieldId} />
      ) : null}
      {body}
      <input
        ref={inputRef}
        id={fieldId}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        multiple={multiple}
        accept={accept ?? acceptFor[fileType]}
        required={required && !files.length}
        disabled={disabled}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          select(Array.from(event.target.files ?? []))
          event.target.value = ''
        }}
      />
      {helper ? (
        <div role={error && size === 'small' ? 'alert' : undefined} className="flex">
          <HelperText id={helperId} state={error && size === 'small' ? 'error' : 'neutral'}>
            {helper}
          </HelperText>
        </div>
      ) : null}
    </div>
  )
}

export { FileUpload }
export type {
  FileUploadProps,
  FileUploadSize,
  FileUploadedLayout,
  FileUploadFileType,
  UploadedFile,
}
