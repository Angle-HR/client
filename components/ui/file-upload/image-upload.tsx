'use client'

import { useId, useRef, type ChangeEvent } from 'react'

import { Avatar } from '../avatar/avatar'
import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { HelperText } from '../input/helper-text'
import { LabelWrapper } from '../input/label-wrapper'
import { Chip } from '../tags/chip'

import { IMAGE_UPLOAD } from './file-upload.figma'
import { UploadDropzone, type UploadSize } from './upload-dropzone'

type ImageUploadSize = UploadSize

interface ImageUploadProps {
  label?: string
  /** Figma's Show Label 🏷️. Off, `label` still names the field for screen readers. */
  showLabel?: boolean
  helperText?: string
  /** Sets the error state. Small shows it in the helper; Medium and Large inside the field. */
  errorText?: string
  size?: ImageUploadSize
  /** The uploaded image. Set it to show the Uploaded state. */
  imageUrl?: string
  /** The file name in the Medium and Large chip. */
  imageName?: string
  imageAlt?: string
  onImageSelected?: (file: File) => void
  onRemoveImage?: () => void
  accept?: string
  maxSizeMb?: number
  /** Large: the types named in the box, when it takes fewer than every image. */
  formats?: readonly string[]
  /** Large: replaces "or drag and drop here", next to an Upload button (Figma 11311:259062). */
  mainText?: string
  /** Medium and Large: as File Upload's. */
  fill?: boolean | 'narrow'
  /** Figma's "Live on the website": Large's Attach is a Secondary button. */
  live?: boolean
  required?: boolean
  disabled?: boolean
  id?: string
  className?: string
}

/** Figma's ImageUpload (4939:50113). */
function ImageUpload({
  label,
  showLabel = true,
  helperText,
  errorText,
  size = 'large',
  imageUrl,
  imageName,
  imageAlt,
  onImageSelected,
  onRemoveImage,
  accept = 'image/*',
  maxSizeMb,
  formats = IMAGE_UPLOAD.formats,
  mainText,
  fill = false,
  live = false,
  required,
  disabled = false,
  id,
  className = '',
}: ImageUploadProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const helperId = `${fieldId}-helper`
  const inputRef = useRef<HTMLInputElement>(null)
  const error = Boolean(errorText)
  const helper = error && size === 'small' ? errorText : helperText
  const name = imageName ?? imageAlt ?? 'Image'
  const select = (list: File[]) => {
    if (list[0]) onImageSelected?.(list[0])
  }
  const open = () => {
    if (!disabled) inputRef.current?.click()
  }

  let body
  if (!imageUrl)
    body = (
      <UploadDropzone
        size={size}
        buttonLabel={IMAGE_UPLOAD.button.label}
        smallIcon={IMAGE_UPLOAD.icon.small}
        mediumIcon={IMAGE_UPLOAD.icon.medium}
        tiles="image"
        formats={[...formats]}
        mainText={mainText}
        maxSizeMb={maxSizeMb}
        error={error}
        errorMessage={size === 'small' ? undefined : errorText}
        controlLabel={label ? `Upload ${label}` : 'Upload an image'}
        describedBy={helper ? helperId : undefined}
        disabled={disabled}
        fill={fill}
        live={live}
        onOpen={open}
        onDropFiles={select}
      />
    )
  else if (size === 'small' || size === 'button')
    body = (
      // Figma: the image alone. The remove button on hover and focus is not in Figma.
      <span className="group/image relative inline-flex w-fit">
        <Avatar type="image" size={44} circular={false} src={imageUrl} alt={imageAlt ?? name} />
        <IconButton
          variant="light"
          size="xs"
          icon={<MaskIcon src="/dashboard/icons/x-mark-solid.svg" size={10} />}
          aria-label={`Remove ${name}`}
          onClick={onRemoveImage}
          disabled={disabled}
          className="absolute -top-[6px] -right-[6px] rounded-full bg-bg-secondary opacity-0 shadow-[0_0_0_0.5px_var(--color-border-transparent-medium)] group-has-focus-visible/image:opacity-100 group-hover/image:opacity-100"
        />
      </span>
    )
  else
    body = (
      <Chip
        label={name}
        removable
        onRemove={onRemoveImage}
        disabled={disabled}
        className="w-fit"
        icon={
          size === 'large' ? (
            <Avatar type="image-border" size={14} circular={false} src={imageUrl} alt="" />
          ) : (
            <Avatar
              type="icon"
              colour="blue"
              size={14}
              circular={false}
              icon={<MaskIcon src="/dashboard/icons/photo-solid.svg" size={10} />}
            />
          )
        }
      />
    )

  return (
    <div className={`flex flex-col gap-6 ${disabled ? 'opacity-40' : ''} ${className}`}>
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
        accept={accept}
        required={required && !imageUrl}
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

export { ImageUpload }
export type { ImageUploadProps, ImageUploadSize }
