'use client'

import { useEffect, useRef, useState } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  Button,
  DateInput,
  EMPTY_DATE,
  FileUpload,
  IconButton,
  ImageUpload,
  ListItemSelected,
  ListItemToggle,
  TextInput,
} from '@/components/ui'
import { EditableItem, EditableItemAdd, EditableItemList } from '@/components/ui/editable-item'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { LinearScale } from '@/components/ui/linear-scale'
import { MENU_ENTER, MENU_KEY_INSTANT } from '@/components/ui/shared/menu-motion'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import {
  QUESTION_TYPES,
  changeQuestionType,
  hasRequiredToggle,
  isChoiceType,
  readyQuestion,
  typeOption,
} from '@/lib/jobs/application-form'

import type { EditableItemControlProp, ReorderHandleProps } from '@/components/ui/editable-item'
import type { FormQuestion, QuestionType } from '@/lib/jobs/application-form'

/**
 * The editor a question opens into: Figma's "Inputs/Add a question +"
 * (5409:78196), holding the type's "Inputs/Form blocks 🧱" (5402:57613, Live
 * on the website = no). Every part is a docs component.
 *
 * The card: bg/secondary, a 0.5px border/Transparent/medium edge inside,
 * 12px corners and general shadow/x-small. 8px above, 18px right, 20px below,
 * nothing on the left, where the 24px grip (IconButton, light) sits. Beside it
 * a column, 14px gaps: the form block, then Save, Delete and Required.
 *
 * The form block: the type button (Button, Tertiary, Blue, 24px), 14px, then
 * the fields 10px apart. Choice types, the scale, the uploads and the date
 * have unlabelled Question and Description fields; the text types label them.
 */

const TYPE_ICONS: Record<QuestionType, string> = {
  short_text: 'short-text-2-solid',
  long_text: 'long-text-solid',
  number: 'hashtag-solid',
  email: 'at-symbol-solid',
  phone_number: 'phone-solid',
  single_choice: 'radio-single-choice-solid',
  multiple_choice: 'multiple-choice-solid',
  checkbox: 'checkbox-solid',
  dropdown: 'chevron-double-down-outline',
  linear_scale: 'linear-scale-solid',
  image_upload: 'photo-upload-solid',
  file_upload: 'arrow-up-tray-solid',
  link: 'link-solid',
  date: 'calendar-solid',
  autofill_resume: 'document-check-solid',
}

/**
 * What each choice type's options wear, from the Form blocks: Single choice a
 * radio, Multiple choice the 15px checkbox, Checkbox the 18px one with no
 * padding, Dropdown the dropdown item.
 */
const OPTION_CONTROL: Partial<
  Record<QuestionType, { control: EditableItemControlProp; padded: boolean }>
> = {
  single_choice: { control: 'radio', padded: true },
  multiple_choice: { control: 'checkbox', padded: true },
  checkbox: { control: 'checkbox-large', padded: false },
  dropdown: { control: 'dropdown', padded: true },
}

/** The text types label their two fields; the rest show only the placeholders. */
const LABELLED_FIELDS: readonly QuestionType[] = [
  'short_text',
  'long_text',
  'number',
  'email',
  'phone_number',
  'link',
]

const SHORT_TEXT_DESCRIPTION_LIMIT = 24

/** Figma's "Max 5 MB" under both uploads, when the question sets no limit. */
const DEFAULT_MAX_UPLOAD_MB = 5

/** "1st Option", "2nd Option": Figma's placeholders, by position. */
function ordinal(n: number) {
  const tens = n % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')
  return `${n}${suffix} Option`
}

/** A Caption/S Semibold heading over a group of fields, 4px and 7px round its capitals. */
function GroupLabel({ children }: { children: string }) {
  return (
    <span className="px-[7px] py-[4px] text-caption-s leading-16 font-semibold text-text-secondary">
      <span className="block text-trim-cap">{children}</span>
    </span>
  )
}

interface QuestionEditorProps {
  question: FormQuestion
  onChange: (question: FormQuestion) => void
  onSave: (question: FormQuestion) => void
  onDelete: () => void
  /** Not in Figma: Escape closes the editor without saving. */
  onCancel?: () => void
  /** The reorder list's grip, when the question is in the list; a new one has none to move. */
  handle?: ReorderHandleProps
}

function QuestionEditor({
  question,
  onChange,
  onSave,
  onDelete,
  onCancel,
  handle,
}: QuestionEditorProps) {
  const ready = readyQuestion(question)
  const card = useRef<HTMLDivElement>(null)

  useDismiss(Boolean(onCancel), {
    inside: [card],
    outsidePress: false,
    onDismiss: () => onCancel?.(),
  })

  return (
    <div
      ref={card}
      data-question-editor
      className="flex rounded-[12px] bg-bg-secondary pt-[8px] pr-[18px] pb-[20px] shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-slots-xsmall)]"
    >
      {handle ? (
        <IconButton
          {...handle}
          variant="light"
          size="sm"
          aria-label={`Reorder ${question.label || 'question'}`}
          icon={<DashboardIcon name="grip-vertical-solid" size={14} />}
          className="shrink-0 cursor-grab active:cursor-grabbing"
        />
      ) : (
        // A new question isn't in the list yet, so its grip is only drawn.
        <span
          aria-hidden="true"
          className="flex size-[24px] shrink-0 items-center justify-center text-text-tertiary"
        >
          <DashboardIcon name="grip-vertical-solid" size={14} />
        </span>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-[14px]">
        <div className="flex flex-col gap-[14px]">
          <TypePicker
            type={question.type}
            onChange={(type) => onChange(changeQuestionType(question, type))}
          />
          <div className="flex flex-col gap-[10px]">
            <QuestionFields question={question} onChange={onChange} />
            <TypeFields question={question} onChange={onChange} />
          </div>
        </div>

        <div className="flex h-[32px] items-center justify-between gap-[7px]">
          <div className="flex items-center gap-[7px]">
            {/* Not in Figma: Save stays off until the question can be saved as it is. */}
            <Button
              type="button"
              variant="primary"
              accent="blue"
              size="sm"
              disabled={!ready}
              onClick={() => {
                if (ready) onSave(ready)
              }}
              iconSuffix={<DashboardIcon name="check-circle-solid" size={14} />}
            >
              Save
            </Button>
            <Button type="button" variant="secondary" accent="blue" size="sm" onClick={onDelete}>
              Delete
            </Button>
          </div>
          {hasRequiredToggle(question.type) ? (
            <div className="shrink-0">
              <ListItemToggle
                mainText="Required"
                withIcon={false}
                checked={question.required}
                onChange={(required) => onChange({ ...question, required })}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

/** Question and Description: Text inputs, labelled only for the text types. */
function QuestionFields({
  question,
  onChange,
}: {
  question: FormQuestion
  onChange: (question: FormQuestion) => void
}) {
  // Figma's Autofill with resume block has no fields, only the upload.
  if (question.type === 'autofill_resume') return null
  const labelled = LABELLED_FIELDS.includes(question.type)
  const isShortText = question.type === 'short_text'
  return (
    <>
      <TextInput
        label={labelled ? 'Question' : undefined}
        aria-label={labelled ? undefined : 'Question'}
        placeholder="Question"
        value={question.label}
        onChange={(event) => onChange({ ...question, label: event.target.value })}
      />
      <TextInput
        label={
          labelled
            ? isShortText
              ? `Description (Optional, ${SHORT_TEXT_DESCRIPTION_LIMIT} characters max)`
              : 'Description (Optional)'
            : undefined
        }
        aria-label={labelled ? undefined : 'Description (Optional)'}
        placeholder="Description (Optional)"
        value={question.description}
        onChange={(event) =>
          onChange({
            ...question,
            // The short text description is capped at the limit its label states.
            description: isShortText
              ? [...event.target.value].slice(0, SHORT_TEXT_DESCRIPTION_LIMIT).join('')
              : event.target.value,
          })
        }
      />
    </>
  )
}

/** The type button at the top. Opens the list of every question type (Figma 9270:376125). */
function TypePicker({
  type,
  onChange,
}: {
  type: QuestionType
  onChange: (type: QuestionType) => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  // A click anywhere else closes the list, as the dropdown does in the design.
  // Not in Figma: Escape closes it too.
  useDismiss(open, {
    inside: [root],
    onDismiss: () => setOpen(false),
    returnFocus: () => trigger.current,
  })

  // The list takes focus on open, so its arrow keys and typing work at once.
  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus({ preventScroll: true })
  }, [open])

  return (
    <div ref={root} className="relative flex self-start">
      <Button
        ref={trigger}
        type="button"
        variant="tertiary"
        accent="blue"
        size="sm"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        iconPrefix={<DashboardIcon name={TYPE_ICONS[type]} size={14} />}
        iconSuffix={<DashboardIcon name="chevron-down-solid" size={14} />}
      >
        {typeOption(type).pillLabel}
      </Button>

      {open ? (
        <FloatingInput
          width={200}
          maxHeight={260}
          className={`absolute top-[30px] left-0 z-10 origin-top-left ${MENU_ENTER} ${MENU_KEY_INSTANT}`}
          listProps={{ 'aria-label': 'Question type' }}
        >
          <FloatingInputSection>
            {QUESTION_TYPES.map((option) => (
              <ListItemSelected
                key={option.type}
                icon={<DashboardIcon name={TYPE_ICONS[option.type]} size={14} />}
                mainText={option.label}
                selected={option.type === type}
                onClick={() => {
                  onChange(option.type)
                  setOpen(false)
                  trigger.current?.focus({ preventScroll: true })
                }}
              />
            ))}
          </FloatingInputSection>
        </FloatingInput>
      ) : null}
    </div>
  )
}

/**
 * The part that depends on the type: options, the scale, or how the upload or
 * date will look to the candidate. Not in Figma: those previews are inert
 * here; they only show the field.
 */
function TypeFields({
  question,
  onChange,
}: {
  question: FormQuestion
  onChange: (question: FormQuestion) => void
}) {
  if (isChoiceType(question.type)) {
    return <OptionsEditor question={question} onChange={onChange} />
  }
  // The question's own words stand in for Figma's "Label" on the previews.
  const label = question.label.trim() || 'Question'
  const maxSizeMb = question.config.max_mb ?? DEFAULT_MAX_UPLOAD_MB

  switch (question.type) {
    case 'linear_scale': {
      const scale = question.scale ?? { min: 1, max: 10 }
      return (
        <div className="flex flex-col gap-[6px]">
          <GroupLabel>Scale</GroupLabel>
          <div inert>
            <LinearScale min={scale.min} max={scale.max} live={false} aria-label="Scale" />
          </div>
        </div>
      )
    }
    case 'image_upload':
      return (
        <div inert className="w-[300px] max-w-full">
          <ImageUpload size="large" label={label} maxSizeMb={maxSizeMb} />
        </div>
      )
    case 'file_upload':
      return (
        // Figma 5402:57606: the File upload fills the editor's width (Image stays 300px).
        <div inert>
          <FileUpload size="large" fileType="document" label={label} maxSizeMb={maxSizeMb} fill />
        </div>
      )
    case 'date':
      return (
        // Figma 5402:57599: 202px wide here (it hugs its text on the live form).
        <div inert className="w-[202px] max-w-full">
          <DateInput label={label} value={EMPTY_DATE} onChange={() => {}} />
        </div>
      )
    case 'autofill_resume':
      return (
        <div inert className="self-start">
          <FileUpload size="button" fileType="document" label={label} />
        </div>
      )
    default:
      return null
  }
}

/** The options of the four choice types: Editable items, 6px apart, to rename, reorder and add. */
function OptionsEditor({
  question,
  onChange,
}: {
  question: FormQuestion
  onChange: (question: FormQuestion) => void
}) {
  const look = OPTION_CONTROL[question.type] ?? { control: 'radio', padded: true }
  // Options have no ids, so the editor keys them itself and moves the keys
  // with them. A new option (Add Option, or a type change) gets the next key.
  const [ids, setIds] = useState(() => ({
    keys: question.options.map((_, index) => `option-${index}`),
    next: question.options.length,
  }))
  let keys = ids.keys
  if (keys.length !== question.options.length) {
    const fitted = keys.slice(0, question.options.length)
    let next = ids.next
    while (fitted.length < question.options.length) fitted.push(`option-${next++}`)
    setIds({ keys: fitted, next })
    keys = fitted
  }
  const items = question.options.map((option, index) => ({ option, key: keys[index] ?? '' }))

  function setLabel(index: number, label: string) {
    onChange({
      ...question,
      options: question.options.map((item, position) =>
        position === index ? { ...item, label } : item,
      ),
    })
  }

  function addOption() {
    onChange({ ...question, options: [...question.options, { label: '' }] })
  }

  function move(from: number, to: number) {
    const options = [...question.options]
    const [moved] = options.splice(from, 1)
    if (!moved) return
    options.splice(to, 0, moved)
    setIds((current) => {
      const next = [...current.keys]
      const [key] = next.splice(from, 1)
      next.splice(to, 0, key ?? '')
      return { ...current, keys: next }
    })
    onChange({ ...question, options })
  }

  return (
    <div className="flex flex-col gap-[6px]">
      <GroupLabel>Options</GroupLabel>
      <EditableItemList items={items} getKey={(item) => item.key} gap={6} onMove={move}>
        {(item, index, { handle, dragging }) => (
          <EditableItem
            control={look.control}
            padded={look.padded}
            label={`Option ${index + 1}`}
            value={item.option.label}
            placeholder={ordinal(index + 1)}
            onChange={(event) => setLabel(index, event.target.value)}
            // While it's held, the option shows Figma's Hover look.
            state={dragging ? 'hover' : undefined}
            handle={{ ...handle, 'aria-label': `Move option ${index + 1}` }}
          />
        )}
      </EditableItemList>
      <div className="flex">
        <EditableItemAdd control={look.control} padded={look.padded} onClick={addOption} />
      </div>
    </div>
  )
}

export { QuestionEditor, TYPE_ICONS }
