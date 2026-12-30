import { Button } from '../button/button'
import { MaskIcon } from '../icons/mask-icon'

import { DROPZONE_TEXT } from './file-upload.figma'

type FileDropzoneTextState = 'rest' | 'error'

interface FileDropzoneTextProps {
  state?: FileDropzoneTextState
  /** 🌐 Live on the website: a Secondary "Attach" button, 6px from the text. */
  live?: boolean
  /** Shown in the hint line, e.g. ['DOCX', 'PDF']. */
  formats?: string[]
  maxSizeMb?: number
  /** Replaces "or drag and drop here". */
  mainText?: string
  /** Replaces "Upload failed. Try again." */
  errorText?: string
  /**
   * Called by the Attach button. Leave it out when the button sits inside a
   * clickable drop zone: the click reaches the zone. Inside a `<label>`, pass
   * it (a button doesn't activate its label).
   */
  onAttach?: () => void
  /** Names the Attach button for screen readers, e.g. "Attach your CV". */
  attachLabel?: string
  /** Not in Figma: the button's own words and icon, e.g. Replace once a file is in. */
  buttonLabel?: string
  buttonIcon?: string
  disabled?: boolean
  className?: string
}

/**
 * Figma's FileDropzoneText (4937:47369): "Attach" (a 24px Blue button with a
 * paper clip) and "or drag and drop here", over "formats · Max N MB".
 */
function FileDropzoneText({
  state = 'rest',
  live = false,
  formats,
  maxSizeMb,
  mainText = DROPZONE_TEXT.main.text,
  errorText = DROPZONE_TEXT.error.text,
  onAttach,
  attachLabel,
  buttonLabel = DROPZONE_TEXT.attach.label,
  buttonIcon = 'paper-clip-solid',
  disabled,
  className = '',
}: FileDropzoneTextProps) {
  const hint = [
    formats?.length ? formats.join(', ') : undefined,
    maxSizeMb !== undefined ? `Max ${maxSizeMb} MB` : undefined,
  ].filter((part): part is string => Boolean(part))

  return (
    <div className={`flex flex-col items-center gap-[10px] text-center ${className}`}>
      <div className={`flex items-center ${live ? 'gap-[6px]' : 'gap-[2px]'}`}>
        <Button
          type="button"
          size="sm"
          accent="blue"
          variant={live ? 'secondary' : 'tertiary'}
          iconPrefix={<MaskIcon src={`/dashboard/icons/${buttonIcon}.svg`} size={14} />}
          onClick={onAttach}
          disabled={disabled}
          aria-label={attachLabel}
        >
          {buttonLabel}
        </Button>
        <p
          role={state === 'error' ? 'alert' : undefined}
          className={`text-body-xs text-trim-cap ${state === 'error' ? 'text-text-error' : 'text-text-secondary'}`}
        >
          {state === 'error' ? errorText : mainText}
        </p>
      </div>
      {hint.length ? (
        // The trim goes on each part: they're flex items, and a flex container's
        // own text-box trim doesn't reach them. Trimmed, the line is 7px, as in Figma.
        <p className="flex items-center gap-[3px] text-caption-s text-text-tertiary">
          {hint.map((part, i) => (
            <span key={part} className="contents">
              {i ? (
                <span aria-hidden="true" className="text-trim-cap">
                  ·
                </span>
              ) : null}
              <span className="text-trim-cap">{part}</span>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  )
}

export { FileDropzoneText }
export type { FileDropzoneTextProps, FileDropzoneTextState }
