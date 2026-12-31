'use client'

import { useState, type DragEvent, type ReactNode } from 'react'

import { Button } from '../button/button'
import { MaskIcon } from '../icons/mask-icon'

import { FileDropzoneText } from './file-dropzone-text'
import { FileTypes, type FileTypesVariant } from './file-types'
import { FILE_UPLOAD } from './file-upload.figma'

type UploadSize = 'button' | 'small' | 'medium' | 'large'

interface UploadDropzoneProps {
  size: UploadSize
  /** The empty field's text and icons, which differ between files and images. */
  buttonLabel: string
  smallIcon: string
  mediumIcon: string
  tiles?: FileTypesVariant
  formats?: string[]
  maxSizeMb?: number
  error: boolean
  /** Medium and Large: the message inside the field on error. */
  errorMessage?: string
  /** Names the control for screen readers. */
  controlLabel: string
  describedBy?: string
  disabled?: boolean
  /**
   * Medium and Large: stretch to the container instead of stopping at 300px.
   * `narrow` stretches only while the nearest `@container` is a phone's width.
   */
  fill?: boolean | 'narrow'
  /** Large: replaces "or drag and drop here", with Attach reading Upload. */
  mainText?: string
  /** Large: Attach as a Secondary button (Figma's "Live on the website"). */
  live?: boolean
  /**
   * Not in Figma, Large only: a file is already in (shown under the box), so
   * the tiles go and the button reads Replace; the box stays to drop another on.
   */
  replacing?: boolean
  onOpen: () => void
  onDropFiles: (files: File[]) => void
}

/** "DOCX, DOTX or PDF". */
function joinFormats(formats: string[]): string {
  return formats.length > 1
    ? `${formats.slice(0, -1).join(', ')} or ${formats[formats.length - 1]}`
    : (formats[0] ?? '')
}

/** Drop handlers plus the Hover look while a file is over the field (not in Figma). */
function useDrop(disabled: boolean | undefined, onDropFiles: (files: File[]) => void) {
  const [over, setOver] = useState(false)
  return {
    'data-drag': over || undefined,
    onDragEnter: (event: DragEvent) => {
      event.preventDefault()
      if (!disabled) setOver(true)
    },
    onDragOver: (event: DragEvent) => event.preventDefault(),
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      setOver(false)
      if (disabled) return
      const files = Array.from(event.dataTransfer.files)
      if (files.length) onDropFiles(files)
    },
  }
}

// Small and Medium (Figma): Rest is a light fill and border; Hover a medium
// fill and no border; Error the danger fill. Focus and drag show Hover (not in Figma).
const HOVER =
  'hover:bg-bg-transparent-medium hover:border-transparent focus-visible:bg-bg-transparent-medium focus-visible:border-transparent data-[drag]:bg-bg-transparent-medium data-[drag]:border-transparent'
const BOX = (error: boolean) =>
  `rounded-sm-8 border outline-none ${error ? 'bg-bg-danger border-border-transparent-lighter' : `bg-bg-transparent-light border-border-transparent-lighter ${HOVER}`}`

/** The empty upload field, by Figma's Type: Button, Small, Medium or Large. */
function UploadDropzone({
  size,
  buttonLabel,
  smallIcon,
  mediumIcon,
  tiles,
  formats,
  maxSizeMb,
  mainText,
  error,
  errorMessage,
  controlLabel,
  describedBy,
  disabled,
  fill = false,
  live = false,
  replacing = false,
  onOpen,
  onDropFiles,
}: UploadDropzoneProps) {
  // 378px is Figma's live Form block, where the box is still 300px.
  const width =
    fill === 'narrow'
      ? 'w-full max-w-[300px] @max-[378px]:max-w-none'
      : fill
        ? 'w-full'
        : 'w-full max-w-[300px]'
  const drop = useDrop(disabled, onDropFiles)
  const max = maxSizeMb !== undefined ? `Max ${maxSizeMb} MB` : undefined

  if (size === 'button')
    return (
      <Button
        type="button"
        variant="primary"
        accent="default"
        size="md"
        iconPrefix={<MaskIcon src="/dashboard/icons/arrow-up-tray-solid.svg" size={14} />}
        onClick={onOpen}
        disabled={disabled}
        aria-describedby={describedBy}
        {...drop}
        // Figma's 186px; `fill` stretches it to the container (not in Figma).
        className={fill === true ? 'w-full' : 'w-[186px]'}
      >
        {buttonLabel}
      </Button>
    )

  if (size === 'small')
    return (
      <button
        type="button"
        aria-label={controlLabel}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={onOpen}
        {...drop}
        className={`group/upload flex size-[72px] shrink-0 items-center justify-center disabled:cursor-not-allowed ${BOX(error)}`}
      >
        <MaskIcon
          src={`/dashboard/icons/${smallIcon}.svg`}
          size={20}
          className={
            error
              ? 'text-text-tertiary'
              : 'text-text-tertiary group-hover/upload:text-text-secondary group-focus-visible/upload:text-text-secondary group-data-[drag]/upload:text-text-secondary'
          }
        />
      </button>
    )

  if (size === 'medium')
    return (
      <button
        type="button"
        aria-label={controlLabel}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={onOpen}
        {...drop}
        className={`flex h-[90px] ${width} flex-col items-center justify-center gap-[14px] disabled:cursor-not-allowed ${BOX(error)}`}
      >
        <MaskIcon
          src={`/dashboard/icons/${mediumIcon}.svg`}
          size={20}
          className="text-text-secondary"
        />
        <span className="flex flex-col items-center gap-[6px] text-center">
          <span
            role={error ? 'alert' : undefined}
            className={`text-body-xs text-trim-cap ${error ? 'text-text-error' : 'text-text-secondary'}`}
          >
            {error ? (errorMessage ?? FILE_UPLOAD.medium.main.error) : FILE_UPLOAD.medium.main.text}
          </span>
          {error && formats?.length ? (
            <span className="text-caption-s text-trim-cap text-text-error">
              {[`Use ${joinFormats(formats)}`, max].filter(Boolean).join(' · ')}
            </span>
          ) : max ? (
            <span
              className={`text-caption-s text-trim-cap ${error ? 'text-text-error' : 'text-text-tertiary'}`}
            >
              {max}
            </span>
          ) : null}
        </span>
      </button>
    )

  return (
    // The whole box opens the picker for a pointer; the Attach button is the
    // keyboard's way in, so the box itself isn't focusable.
    <div
      onClick={disabled ? undefined : onOpen}
      {...drop}
      className={`relative flex ${width} cursor-pointer flex-col gap-[14px] rounded-sm-8 px-[12px] py-[24px] ${
        error ? '' : 'hover:bg-bg-transparent-lighter data-[drag]:bg-bg-transparent-lighter'
      } ${disabled ? 'cursor-not-allowed' : ''}`}
    >
      {/* Figma's 2px-on 2px-off dashed stroke, which a CSS dashed border can't draw. */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        <rect
          x="0.5"
          y="0.5"
          rx="7.5"
          style={{ width: 'calc(100% - 1px)', height: 'calc(100% - 1px)' }}
          fill="none"
          strokeWidth="1"
          strokeDasharray="2 2"
          className={error ? 'stroke-border-input-error' : 'stroke-border-transparent-medium'}
        />
      </svg>
      {tiles && !replacing ? <FileTypes fileTypes={tiles} /> : null}
      <FileDropzoneText
        state={error ? 'error' : 'rest'}
        live={live}
        {...(mainText
          ? { mainText, buttonLabel: 'Upload', buttonIcon: 'arrow-up-circle-solid' }
          : {})}
        {...(replacing ? { buttonLabel: 'Replace', buttonIcon: 'arrow-path-solid' } : {})}
        formats={formats}
        maxSizeMb={maxSizeMb}
        errorText={errorMessage}
        attachLabel={controlLabel}
        disabled={disabled}
      />
    </div>
  )
}

function AddMore({
  onOpen,
  onDropFiles,
  disabled,
  children,
}: {
  onOpen: () => void
  onDropFiles: (files: File[]) => void
  disabled?: boolean
  children?: ReactNode
}) {
  const drop = useDrop(disabled, onDropFiles)
  const add = FILE_UPLOAD.uploaded.add
  return (
    <div {...drop} className="flex items-center gap-[6px] py-[7px]">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        accent="blue"
        iconPrefix={<MaskIcon src="/dashboard/icons/plus-solid.svg" size={14} />}
        onClick={onOpen}
        disabled={disabled}
      >
        {add.label}
      </Button>
      <p className="text-body-xs text-trim-cap text-text-secondary">{children ?? add.text}</p>
    </div>
  )
}

export { AddMore, UploadDropzone, joinFormats }
export type { UploadSize }
