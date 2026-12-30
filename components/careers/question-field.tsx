'use client'

import { useEffect, useRef, useState, type ChangeEvent, type ReactElement } from 'react'

import {
  Checkbox,
  DateInput,
  FileUpload,
  GroupInput,
  GroupInputField,
  GroupInputLeftText,
  HelperText,
  ImageUpload,
  Input,
  InputSelection,
  Textarea,
} from '@/components/ui'
import { ChoiceItem } from '@/components/ui/editable-item'
import { DROPZONE_TEXT } from '@/components/ui/file-upload/file-upload.figma'
import { UploadDropzone } from '@/components/ui/file-upload/upload-dropzone'
import { LabelWrapper } from '@/components/ui/input/label-wrapper'
import { LinearScale } from '@/components/ui/linear-scale'
import {
  attachmentKind,
  datePartsOf,
  dateText,
  isAcceptedFile,
  withoutProtocol,
} from '@/lib/careers/application'

import { LocationField } from './location-field'
import { PhoneField } from './phone-field'

import type { AnswerValue } from '@/lib/careers/application'
import type { FormQuestion, QuestionType } from '@/lib/jobs/application-form'

/**
 * A question as a candidate sees it. Figma: Inputs/Form blocks 🧱 (5402:57613),
 * Live on the website = yes. The builder's phone preview and the candidate
 * form both draw it, so they can't differ.
 */

interface QuestionControlProps {
  question: FormQuestion
  /** The id the control's input takes, so a label can point at it. Defaults to the question key. */
  inputId?: string
  placeholder?: string
  /** Set only on the candidate form. Without `onChange` the control is display only. */
  value?: AnswerValue
  onChange?: (value: AnswerValue) => void
  /** The field is invalid: its error state shows, without copy. */
  invalid?: boolean
  /** The candidate's country (ISO), which a phone question starts on. */
  country?: string
  /** The id of the text that describes the control. */
  describedBy?: string
  /** Autofill only: the CV picked is being read. */
  reading?: boolean
}

const DEFAULT_MAX_UPLOAD_MB = 5
/** What the file box lists: DOCX, DOTX and PDF (Figma's document formats). */
const DOCUMENT_TYPES = ['.docx', '.dotx', '.pdf']
/** The linear scale when the question has no scale of its own. */
const DEFAULT_SCALE_MIN = 1
const DEFAULT_SCALE_MAX = 10

const INPUT_TYPES: Partial<Record<QuestionType, string>> = { email: 'email', number: 'number' }

const nothing = () => {}

/** The default form's Location, or a short text question that asks where someone is. */
function isLocationQuestion(question: FormQuestion): boolean {
  return (
    question.type === 'short_text' &&
    (question.key === 'location' ||
      /^(location|city|where are you based)\b/i.test(question.label.trim()))
  )
}

/** The labels a multi-choice question holds: its answers as strings, not files. */
function pickedLabels(value: AnswerValue | undefined): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function textOf(value: AnswerValue | undefined): string {
  return typeof value === 'string' ? value : ''
}

/** The input for one question. */
function QuestionControl({
  question,
  inputId,
  placeholder,
  value,
  onChange,
  invalid = false,
  country,
  describedBy,
  reading = false,
}: QuestionControlProps): ReactElement {
  const interactive = onChange !== undefined
  const id = inputId ?? question.key
  const required = question.required || undefined
  const field = {
    'aria-invalid': invalid || undefined,
    'aria-required': required,
    'aria-describedby': describedBy,
  }
  const group = { 'aria-label': question.label, 'aria-describedby': describedBy }

  switch (question.type) {
    case 'autofill_resume':
      // The CV is read in the browser and fills in the empty answers it has
      // details for (the user's call, 29 Dec). In the builder's preview,
      // with no onChange, the button is drawn and does nothing.
      return (
        <AutofillControl
          label={question.label}
          inputId={id}
          reading={reading}
          describedBy={describedBy}
          onPick={interactive ? (file) => onChange([file]) : undefined}
        />
      )

    case 'long_text':
      return (
        <Textarea
          id={id}
          placeholder={placeholder}
          {...field}
          {...(interactive
            ? { value: textOf(value), onValueChange: (text: string) => onChange(text) }
            : {})}
        />
      )

    case 'single_choice':
      return (
        <div
          role="radiogroup"
          {...group}
          aria-required={required}
          aria-invalid={invalid || undefined}
          className="flex flex-col gap-[6px]"
        >
          {question.options.map((option, index) => (
            <ChoiceItem
              key={`${index}-${option.label}`}
              type="radio"
              // The id is unique on the page; two forms could share a question's key.
              name={id}
              label={option.label}
              {...(interactive
                ? { checked: value === option.label, onChange: () => onChange(option.label) }
                : {})}
            />
          ))}
        </div>
      )

    case 'multiple_choice':
    case 'checkbox': {
      const picked = pickedLabels(value)
      // Figma: Multiple choice puts each 18px box in its own card, 6px apart;
      // Checkbox is a bare list of 15px boxes, 8px apart.
      const cards = question.type === 'multiple_choice'
      return (
        <div
          role="group"
          {...group}
          className={`flex flex-col ${cards ? 'gap-[6px]' : 'items-start gap-[8px]'}`}
        >
          {question.options.map((option, index) => {
            const answer = {
              label: option.label,
              'aria-invalid': invalid || undefined,
              ...(interactive
                ? {
                    checked: picked.includes(option.label),
                    onChange: (event: ChangeEvent<HTMLInputElement>) =>
                      onChange(
                        event.target.checked
                          ? [...picked, option.label]
                          : picked.filter((item) => item !== option.label),
                      ),
                  }
                : {}),
            }
            const key = `${index}-${option.label}`
            return cards ? (
              <ChoiceItem key={key} type="checkbox" {...answer} />
            ) : (
              <Checkbox key={key} size={15} hoverable={false} {...answer} />
            )
          })}
        </div>
      )
    }

    case 'dropdown':
      return (
        <InputSelection
          id={id}
          label={question.label}
          showLabel={false}
          aria-label={question.label}
          aria-describedby={describedBy}
          // Figma's placeholder says the options can be searched, so they can.
          searchable
          placeholder="Search for an option..."
          required={question.required}
          invalid={invalid}
          options={question.options.map((option) => ({ value: option.label, label: option.label }))}
          {...(interactive
            ? {
                value: textOf(value),
                onChange: (next: string | string[]) =>
                  onChange(Array.isArray(next) ? (next[0] ?? '') : next),
              }
            : {})}
        />
      )

    case 'linear_scale':
      return (
        <LinearScale
          id={id}
          {...group}
          aria-invalid={invalid || undefined}
          min={question.scale?.min ?? DEFAULT_SCALE_MIN}
          max={question.scale?.max ?? DEFAULT_SCALE_MAX}
          required={question.required}
          {...(interactive ? { value: typeof value === 'number' ? value : null, onChange } : {})}
        />
      )

    case 'image_upload':
    case 'file_upload':
      return (
        <UploadControl
          question={question}
          inputId={id}
          invalid={invalid}
          file={Array.isArray(value) && value[0] instanceof File ? value[0] : undefined}
          onChange={onChange}
        />
      )

    case 'link':
      return (
        <GroupInput id={id} size="md" required={question.required}>
          <GroupInputLeftText text="https://" />
          <GroupInputField
            inputMode="url"
            autoCapitalize="none"
            placeholder={placeholder}
            {...field}
            {...(interactive
              ? {
                  value: textOf(value),
                  // The panel already says https://, so a pasted address drops its own.
                  onChange: (event: ChangeEvent<HTMLInputElement>) =>
                    onChange(withoutProtocol(event.target.value)),
                }
              : {})}
          />
        </GroupInput>
      )

    case 'phone_number':
      return (
        <PhoneField
          id={id}
          label={question.label}
          defaultCountry={country}
          placeholder={placeholder}
          invalid={invalid}
          required={question.required}
          aria-describedby={describedBy}
          {...(interactive ? { value: textOf(value), onChange } : {})}
        />
      )

    case 'date':
      return (
        <DateInput
          id={id}
          label={question.label}
          showLabel={false}
          required={question.required}
          invalid={invalid}
          aria-describedby={describedBy}
          value={datePartsOf(textOf(value))}
          onChange={(parts) => onChange?.(dateText(parts))}
          className="self-start"
        />
      )

    default:
      // A location question suggests places as the candidate types (the
      // user's call, 29 Dec).
      if (isLocationQuestion(question))
        return (
          <LocationField
            id={id}
            value={textOf(value)}
            onChange={interactive ? (text) => onChange(text) : undefined}
            placeholder={placeholder}
            invalid={invalid}
            required={question.required}
            describedBy={describedBy}
          />
        )
      // Short text, number and email show one line.
      return (
        <Input
          id={id}
          size="md"
          type={INPUT_TYPES[question.type] ?? 'text'}
          placeholder={placeholder}
          {...field}
          {...(interactive
            ? {
                value: textOf(value),
                onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value),
              }
            : {})}
        />
      )
  }
}

/** Autofill's Upload file button, with its own file input: PDF and Word only. */
function AutofillControl({
  label,
  inputId,
  reading,
  describedBy,
  onPick,
}: {
  label: string
  inputId: string
  reading: boolean
  describedBy?: string
  onPick?: (file: File) => void
}): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <UploadDropzone
        size="button"
        buttonLabel={reading ? 'Reading…' : 'Upload file'}
        smallIcon="arrow-up-tray-solid"
        mediumIcon="arrow-up-tray-solid"
        error={false}
        controlLabel={label}
        describedBy={describedBy}
        disabled={reading}
        fill
        onOpen={onPick ? () => inputRef.current?.click() : nothing}
        onDropFiles={(files) => {
          if (files[0]) onPick?.(files[0])
        }}
      />
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        accept=".pdf,.docx,.dotx"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onPick?.(file)
          event.target.value = ''
        }}
      />
    </>
  )
}

interface UploadControlProps {
  question: FormQuestion
  inputId: string
  invalid: boolean
  /** The file kept for the question. */
  file?: File
  onChange?: (files: File[]) => void
}

/**
 * An upload question: Figma's Large ImageUpload or File Upload, with the live
 * site's Attach button. One file is kept, and takes the box's place; one the
 * question does not accept shows the design's error state.
 */
function UploadControl({
  question,
  inputId,
  invalid,
  file,
  onChange,
}: UploadControlProps): ReactElement {
  const [rejected, setRejected] = useState(false)
  const [imageUrl, setImageUrl] = useState('')
  const shownUrl = useRef('')

  function showImage(next: string): void {
    if (shownUrl.current) URL.revokeObjectURL(shownUrl.current)
    shownUrl.current = next
    setImageUrl(next)
  }
  useEffect(
    () => () => {
      if (shownUrl.current) URL.revokeObjectURL(shownUrl.current)
    },
    [],
  )

  const isImage = question.type === 'image_upload'
  // The box lists DOCX, DOTX and PDF, so a file question with no types of its
  // own takes only those: a PNG CV is turned away (the user's call, 29 Dec).
  const rules =
    isImage || question.config.accept?.length
      ? question.config
      : { ...question.config, accept: DOCUMENT_TYPES }

  function pick(picked: File | undefined): void {
    if (!picked || !onChange) return
    const accepted = isAcceptedFile(picked, rules)
    setRejected(!accepted)
    if (!accepted) return
    if (isImage) showImage(URL.createObjectURL(picked))
    onChange([picked])
  }
  function remove(): void {
    setRejected(false)
    if (isImage) showImage('')
    onChange?.([])
  }

  const shared = {
    id: inputId,
    size: 'large' as const,
    label: question.label,
    showLabel: false,
    live: true,
    // Figma stops at 300px in the block (5402:57602); the whole width instead,
    // as on a phone (9270:378255), at the user's request (29 Dec).
    fill: true,
    maxSizeMb: question.config.max_mb ?? DEFAULT_MAX_UPLOAD_MB,
    accept: rules.accept?.join(','),
    // Figma has one error text. Not in Figma: a missing file says so instead.
    errorText: rejected
      ? DROPZONE_TEXT.error.text
      : invalid && !file
        ? `Attach a file for "${question.label}".`
        : undefined,
  }

  const upload = isImage ? (
    <ImageUpload
      {...shared}
      accept={shared.accept ?? 'image/*'}
      imageUrl={file ? imageUrl : undefined}
      imageName={file?.name}
      onImageSelected={pick}
      onRemoveImage={remove}
    />
  ) : (
    <FileUpload
      {...shared}
      fileType="document"
      multiple={false}
      addMore={false}
      replaceable
      files={file ? [{ id: file.name, name: file.name, type: attachmentKind(file.name) }] : []}
      onFilesSelected={(files) => pick(files[0])}
      onRemoveFile={remove}
    />
  )
  return <div className="@container">{upload}</div>
}

/** The types whose field shows the description as its placeholder, as Figma draws them. */
const PLACEHOLDER_TYPES: ReadonlySet<QuestionType> = new Set([
  'short_text',
  'long_text',
  'number',
  'email',
  'phone_number',
  'link',
])

/** Types with no single input for a label to point at; their group is named instead. */
const GROUP_TYPES: ReadonlySet<QuestionType> = new Set([
  'autofill_resume',
  'single_choice',
  'multiple_choice',
  'checkbox',
  'linear_scale',
])

/**
 * The longest description a field can show whole as its placeholder, at phone
 * width. Not in Figma: a longer one goes under the title, as the other types'
 * do (and as 9346:561728 has it), so none of it is cut off.
 */
const PLACEHOLDER_LIMIT = 36

/** Not in Figma: these have no red field to show a missing answer, so words say it. */
const CHOICE_TYPES: ReadonlySet<QuestionType> = new Set([
  'single_choice',
  'multiple_choice',
  'checkbox',
  'linear_scale',
])
const CHOICE_ERROR = 'Choose an answer.'

/** Figma 5402:57594, capitals as drawn. */
const PHONE_HELPER = 'Don’t add Your Country Code'

interface QuestionFieldProps extends QuestionControlProps {
  inputId: string
  /** The error's words. Null or undefined shows the helper text. */
  error?: string | null
  /** Shown in the helper's place when there's no error, e.g. what autofill did. */
  note?: string
}

/**
 * One question: its title, the control and the helper text, 6px apart (8px
 * before Autofill's button), as Figma's live Form blocks have them.
 */
function QuestionField({
  question,
  inputId,
  placeholder,
  error,
  note,
  ...control
}: QuestionFieldProps): ReactElement {
  const { type, description, helper_text: helperText } = question
  const inField = PLACEHOLDER_TYPES.has(type) && description.length <= PLACEHOLDER_LIMIT
  const problem = error ?? (control.invalid && CHOICE_TYPES.has(type) ? CHOICE_ERROR : undefined)
  const helper = problem ?? note ?? (helperText || (type === 'phone_number' ? PHONE_HELPER : ''))
  const helperId = `${inputId}-help`
  return (
    <div
      data-question={type}
      data-question-key={question.key}
      className={`flex min-w-0 flex-col ${type === 'autofill_resume' ? 'gap-[8px]' : 'gap-[6px]'}`}
    >
      <LabelWrapper
        prod
        label={question.label}
        required={question.required && type !== 'autofill_resume'}
        subtext={(!inField && description) || undefined}
        htmlFor={GROUP_TYPES.has(type) ? undefined : inputId}
      />
      <QuestionControl
        {...control}
        question={question}
        inputId={inputId}
        placeholder={(inField && description) || placeholder}
        describedBy={helper ? helperId : undefined}
      />
      {helper ? (
        <div role={problem ? 'alert' : undefined} className="flex">
          {/* Figma's text area has no inset on its helper. */}
          <HelperText
            id={helperId}
            state={problem ? 'error' : 'neutral'}
            inset={type !== 'long_text'}
          >
            {helper}
          </HelperText>
        </div>
      ) : null}
    </div>
  )
}

export { QuestionControl, QuestionField }
export type { QuestionControlProps, QuestionFieldProps }
