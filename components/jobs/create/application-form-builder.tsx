'use client'

import { useEffect, useRef, useState } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { QuestionEditor, TYPE_ICONS } from '@/components/jobs/create/application-question-editor'
import { JobToast } from '@/components/jobs/job-toast'
import {
  Button,
  Checkbox,
  Divider,
  IconButton,
  InputSelection,
  ListItemButton,
  Modal,
  ModalActions,
  TextButton,
  TextInput,
  Toggle,
} from '@/components/ui'
import { EditableItemList } from '@/components/ui/editable-item'
import { ListItemContent } from '@/components/ui/list'
import { UnsavedChanges } from '@/components/unsaved-changes'
import {
  PURPOSE_MAX_LENGTH,
  QUESTION_SECTIONS,
  QUESTION_TYPES,
  SPECIAL_CATEGORIES,
  addQuestion,
  createQuestion,
  isChoiceType,
  isSpecialCategoryChecked,
  legalConditionsFor,
  moveQuestion,
  questionsInSection,
  removeQuestion,
  restoreQuestion,
  setSpecialCategory,
  updateDeclaration,
  updateQuestion,
} from '@/lib/jobs/application-form'
import { isSameData } from '@/lib/same-data'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { ReorderHandleProps } from '@/components/ui/editable-item'
import type {
  ApplicationForm,
  DeclarationIssues,
  FormQuestion,
  SpecialCategoryKey,
  QuestionSection,
  QuestionType,
} from '@/lib/jobs/application-form'
import type { Dispatch, SetStateAction } from 'react'

/**
 * The left column of "Create Application Form": the rows of each section, the
 * inline editor, the Add a question modal and the footer. Figma: 9270:375985
 * (default), 9270:376285 (a question open), 9270:376125 (type dropdown),
 * 9270:377879 (Add a question), 9270:377778 (Question removed toast).
 *
 * Each section is its heading, 24px, then the rows, the open editor and "Add
 * a question" 6px apart. A row is a List Item/Button; clicking it opens it
 * into the editor in its place.
 *
 * The page saves the form; this column only reports the footer's clicks.
 */

const SECTION_TITLES: Record<QuestionSection, string> = {
  personal_information: 'PERSONAL INFORMATION',
  profile: 'PROFILE',
  eligibility: 'ELIGIBILITY, AVAILABILITY & COMPENSATION',
  screening: 'SCREENING QUESTIONS',
}

const SECTION_NOTES: Partial<Record<QuestionSection, string>> = {
  screening: 'Ask to important questions to qualify applicants.',
}

const SECTION_HEADING =
  'flex h-[7px] items-center text-caption-s leading-none font-semibold text-text-secondary'
const SECTION_NOTE = 'text-body-xs leading-19_2 text-text-tertiary'

interface ApplicationFormBuilderProps {
  /** Where the Back buttons go: the job details step for this job. */
  backHref: string
  /** The form, owned by the page so the phone preview can show it live. */
  form: ApplicationForm
  onFormChange: Dispatch<SetStateAction<ApplicationForm>>
  /** The form has edits that aren't saved: leaving asks first. An open question's edits count too. */
  unsaved?: boolean
  /** The form can't be saved, so there is nothing to ask about. */
  locked?: boolean
  /** Save & continue, and the footer's Back. */
  onSave: () => void
  saveDisabled: boolean
  onBack: () => void
  /** Problems with the ticked special categories, shown under their fields. */
  declarationErrors?: Partial<Record<SpecialCategoryKey, DeclarationIssues>>
}

/**
 * A question as its editor first shows it. A choice question with no options
 * yet opens with Figma's two empty ones ("1st Option", "2nd Option"); empty
 * options aren't saved.
 */
function asOpened(question: FormQuestion): FormQuestion {
  return isChoiceType(question.type) && question.options.length === 0
    ? { ...question, options: [{ label: '' }, { label: '' }] }
    : question
}

function ApplicationFormBuilder({
  backHref,
  form,
  onFormChange: setForm,
  unsaved = false,
  locked = false,
  onSave,
  saveDisabled,
  onBack,
  declarationErrors = {},
}: ApplicationFormBuilderProps) {
  // The question being added, in the section it was added to. Only one at a time.
  const [draft, setDraft] = useState<FormQuestion | null>(null)
  // A saved question opened for editing, and its unsaved changes. Opening one
  // closes any other editor (and a new question's) without saving it.
  const [editing, setEditing] = useState<FormQuestion | null>(null)
  // The section whose "Add a question" modal is open.
  const [pickingFor, setPickingFor] = useState<QuestionSection | null>(null)
  // The question whose trash was pressed, waiting on the confirm modal.
  const [confirmingDelete, setConfirmingDelete] = useState<FormQuestion | null>(null)
  const [toast, setToast] = useState<JobToastState | null>(null)
  const [keepForFuture, setKeepForFuture] = useState(false)
  // Toast ids only need to change between toasts; a counter keeps them stable in render.
  const toastIds = useRef(0)

  function removeRow(question: FormQuestion) {
    const index = questionsInSection(form, question.section).indexOf(question)
    setForm((current) => removeQuestion(current, question.key))
    toastIds.current += 1
    setToast({
      id: toastIds.current,
      kind: 'undoable',
      message: 'Question removed',
      onUndo: () => setForm((current) => restoreQuestion(current, question, index)),
    })
  }

  function startDraft(type: QuestionType) {
    if (!pickingFor) return
    setDraft(createQuestion(crypto.randomUUID(), type, pickingFor))
    setEditing(null)
    setPickingFor(null)
  }

  function saveDraft(question: FormQuestion) {
    setForm((current) => addQuestion(current, question))
    setDraft(null)
  }

  function openQuestion(question: FormQuestion) {
    setDraft(null)
    setEditing(asOpened(question))
  }

  const opened = editing && form.questions.find((question) => question.key === editing.key)
  const writing = draft !== null || Boolean(opened && !isSameData(editing, asOpened(opened)))

  // The row to focus once its editor has closed and the row is back (not in Figma).
  const refocus = useRef<string | null>(null)
  useEffect(() => {
    const key = refocus.current
    if (!key) return
    refocus.current = null
    document
      .querySelector<HTMLElement>(`[data-question-key="${CSS.escape(key)}"] [data-row-cover]`)
      ?.focus()
  })

  /** Closes the open question and puts focus back on its row. */
  function closeEditor(key: string) {
    refocus.current = key
    setEditing(null)
  }

  function saveEdit(question: FormQuestion) {
    const { key, section: _section, ...patch } = question
    setForm((current) => updateQuestion(current, key, patch))
    closeEditor(key)
  }

  return (
    <div className="flex flex-col gap-40">
      <div className="flex h-[24px] items-center">
        <TextButton
          size="md"
          iconLeft={<DashboardIcon name="chevron-left-solid" size={11} />}
          href={backHref}
        >
          Back
        </TextButton>
      </div>

      <div className="flex flex-col gap-[16px]">
        <h1 className="-my-[9px] text-subtitle-l leading-[33.1px] font-semibold text-text-primary">
          Create Application Form
        </h1>
        <p className="-my-[5px] text-body-xs leading-19_2 font-medium text-text-secondary">
          Set the questions candidates answer when they apply.
        </p>
      </div>

      <div className="flex h-[4px] shrink-0 items-center">
        <Divider />
      </div>

      {QUESTION_SECTIONS.map((section) => {
        const rows = questionsInSection(form, section)
        return (
          <section key={section} className="flex flex-col gap-24">
            <div className="flex flex-col gap-[8px]">
              <h2 className={SECTION_HEADING}>{SECTION_TITLES[section]}</h2>
              {SECTION_NOTES[section] ? (
                <p className={SECTION_NOTE}>{SECTION_NOTES[section]}</p>
              ) : null}
            </div>

            {/* Figma: the rows, the open editor and "Add a question" 6px apart.
                The DS reorder list: drag a row by its grip, or focus the grip and
                press ↑ or ↓. Rows only move within their own section, and locked
                rows have no grip and keep their place. */}
            <div className="flex flex-col gap-[6px]">
              <EditableItemList
                items={rows}
                getKey={(question) => question.key}
                gap={6}
                dropIndicator
                onMove={(from, to) => {
                  const moving = rows[from]
                  if (moving) setForm((current) => moveQuestion(current, moving.key, to))
                }}
              >
                {(question, _index, reorder) =>
                  editing?.key === question.key ? (
                    <QuestionEditor
                      question={editing}
                      handle={reorder.handle}
                      onChange={setEditing}
                      onSave={saveEdit}
                      onDelete={() => setConfirmingDelete(question)}
                      onCancel={() => closeEditor(question.key)}
                    />
                  ) : (
                    <QuestionRow
                      question={question}
                      handle={reorder.handle}
                      dragging={reorder.dragging}
                      onOpen={() => openQuestion(question)}
                      onRequiredChange={(required) =>
                        setForm((current) => updateQuestion(current, question.key, { required }))
                      }
                      onRemove={() => setConfirmingDelete(question)}
                    />
                  )
                }
              </EditableItemList>

              {draft?.section === section ? (
                <QuestionEditor
                  question={draft}
                  onChange={setDraft}
                  onSave={saveDraft}
                  onDelete={() => setDraft(null)}
                  onCancel={() => setDraft(null)}
                />
              ) : null}

              <div className="flex">
                <Button
                  type="button"
                  variant="tertiary"
                  accent="blue"
                  size="sm"
                  iconPrefix={<DashboardIcon name="plus-solid" size={14} />}
                  onClick={() => setPickingFor(section)}
                >
                  Add a question
                </Button>
              </div>
            </div>
          </section>
        )
      })}

      <div className="flex h-[4px] shrink-0 items-center">
        <Divider />
      </div>

      <section className="flex flex-col gap-24">
        <div className="flex flex-col gap-[8px]">
          <h2 className={SECTION_HEADING}>SPECIAL CATEGORY DATA</h2>
          <p className={SECTION_NOTE}>
            Will this role collect any of the following? Each category requires an additional Art. 9
            / equivalent condition documented separately.
          </p>
        </div>
        <ul className="flex flex-col gap-[10px]">
          {SPECIAL_CATEGORIES.map((category) => (
            <li key={category.key}>
              {/* Figma 1267:42709: the 15px box with its label on the right, hoverable. */}
              <Checkbox
                size={15}
                label={category.label}
                checked={isSpecialCategoryChecked(form, category.key)}
                onChange={(event) =>
                  setForm((current) =>
                    setSpecialCategory(current, category.key, event.target.checked),
                  )
                }
              />
              {isSpecialCategoryChecked(form, category.key) ? (
                <DeclarationFields
                  form={form}
                  category={category.key}
                  issues={declarationErrors[category.key]}
                  onChange={setForm}
                />
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col items-start gap-[10px] pt-[10px]">
        <div className="flex items-center gap-[10px]">
          <span className="text-body-s text-text-secondary">
            Keep this setup for my future jobs
          </span>
          <Toggle
            size="sm"
            toggled={keepForFuture}
            aria-label="Keep this setup for my future jobs"
            onChange={setKeepForFuture}
          />
        </div>
        <div className="flex gap-[12px]">
          <Button
            type="button"
            variant="secondary"
            accent="blue"
            size="md"
            iconPrefix={<DashboardIcon name="arrow-left-solid" size={14} />}
            onClick={onBack}
          >
            Back
          </Button>
          <Button
            type="button"
            variant="primary"
            accent="blue"
            size="md"
            disabled={saveDisabled}
            onClick={onSave}
            iconSuffix={<DashboardIcon name="check-circle-solid" size={14} />}
          >
            Save &amp; continue
          </Button>
        </div>
      </div>

      <Modal
        open={pickingFor !== null}
        title="Add a question"
        titleAccent="blue"
        icon={<DashboardIcon name="plus-solid" size={14} />}
        width={584}
        padding={20}
        gap={10}
        onClose={() => setPickingFor(null)}
      >
        {/* Figma 9270:378041: three columns 12px apart; in each, a Caption/M
            Semibold label (cap-trimmed in a 20px row) 12px above List
            Item/Default rows that touch. The rows stay buttons so they can be
            reached with the keyboard. */}
        <div className="grid grid-cols-3 gap-[12px]">
          {(['Input', 'Choice', 'Others'] as const).map((group) => (
            <div key={group} className="flex flex-col gap-[12px]">
              <span className="p-[6px] text-caption-m leading-17_6 font-semibold text-text-secondary">
                <span className="block text-trim-cap">{group}</span>
              </span>
              <div className="flex flex-col">
                {QUESTION_TYPES.filter((option) => option.group === group).map((option) => (
                  <button
                    key={option.type}
                    type="button"
                    onClick={() => startDraft(option.type)}
                    className="group/list-item flex h-[32px] w-full items-center gap-[8px] rounded-sm-8 px-[6px] text-left transition-colors duration-100 ease-figma-out hover:bg-bg-transparent-light hover:ease-figma-in"
                  >
                    <ListItemContent
                      mainText={option.label}
                      icon={<DashboardIcon name={TYPE_ICONS[option.type]} size={14} />}
                    />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {confirmingDelete ? (
        <Modal
          open
          title="Remove question"
          titleAccent="red"
          icon={<DashboardIcon name="trash-solid" size={14} />}
          onClose={() => setConfirmingDelete(null)}
        >
          <p className="-my-[5px] text-body-s leading-19_5 font-medium text-text-secondary">
            {`Are you sure you want to remove "${confirmingDelete.label}"?`}
          </p>
          <ModalActions>
            <Button
              variant="primary"
              accent="default"
              size="md"
              onClick={() => setConfirmingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              accent="red"
              size="md"
              onClick={() => {
                removeRow(confirmingDelete)
                if (editing?.key === confirmingDelete.key) setEditing(null)
                setConfirmingDelete(null)
              }}
            >
              Remove
            </Button>
          </ModalActions>
        </Modal>
      ) : null}

      <JobToast toast={toast} onDismiss={() => setToast(null)} />
      {unsaved || (writing && !locked) ? <UnsavedChanges /> : null}
    </div>
  )
}

interface QuestionRowProps {
  question: FormQuestion
  /** The reorder list's grip props; left off locked rows. */
  handle: ReorderHandleProps
  dragging: boolean
  /** Opens the question into the editor. Locked rows don't open. */
  onOpen: () => void
  onRequiredChange: (required: boolean) => void
  onRemove: () => void
}

/**
 * One saved question: Figma's List Item/Button (32px, buttons always shown),
 * the grip in its icon slot, "Required" (or the description) as its sub-text
 * on the right, then the 16px Toggle and the trash (IconButton, light with
 * hover; light and disabled on locked rows). Figma 9270:376285.
 */
function QuestionRow({
  question,
  handle,
  dragging,
  onOpen,
  onRequiredChange,
  onRemove,
}: QuestionRowProps) {
  const showsToggle = question.type !== 'autofill_resume'
  // Drawn as the row's right-hand text: the description when there is one, otherwise "Required".
  const rightText = question.description || (showsToggle ? 'Required' : '')
  const grip = question.locked ? (
    <DashboardIcon name="grip-vertical-solid" size={14} />
  ) : (
    // Positioned, so it sits over the row's own button and takes the drag.
    <button
      type="button"
      {...handle}
      aria-label={`Reorder ${question.label}`}
      className={`relative flex size-[14px] items-center justify-center rounded-[3px] ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <DashboardIcon name="grip-vertical-solid" size={14} />
    </button>
  )
  const toggle = (
    <Toggle
      size="sm"
      toggled={question.required}
      disabled={question.locked}
      aria-label={`Required: ${question.label}`}
      onChange={onRequiredChange}
    />
  )
  // Figma draws a magnifying glass on Autofill with resume's one button; it
  // keeps the trash here, as the row can be removed (the user's call to change).
  const trash = (
    <IconButton
      variant={question.locked ? 'light' : 'light-w-hover'}
      size="sm"
      disabled={question.locked}
      aria-label={`Remove ${question.label}`}
      icon={<DashboardIcon name="trash-solid" size={14} />}
      onClick={onRemove}
    />
  )

  return (
    <div data-question-key={question.key}>
      <ListItemButton
        // Locked rows can't be edited, so they're drawn only.
        as={question.locked ? 'static' : 'row'}
        rowLabel={`Edit ${question.label}`}
        onClick={onOpen}
        mainText={question.label}
        subText={rightText || undefined}
        subTextAlignment={rightText ? 'right' : 'none'}
        icon={grip}
        alwaysShowButton
        button={showsToggle ? 'two' : 'one'}
        trailingButton={showsToggle ? toggle : trash}
        trailingButton2={showsToggle ? trash : undefined}
        // While dragged the row lifts onto its own solid card above the rows it
        // passes (not in Figma).
        className={dragging ? 'bg-bg-secondary shadow-slots-small hover:bg-bg-secondary' : ''}
      />
    </div>
  )
}

export { ApplicationFormBuilder }
export type { ApplicationFormBuilderProps }

interface DeclarationFieldsProps {
  form: ApplicationForm
  category: SpecialCategoryKey
  issues?: DeclarationIssues
  onChange: Dispatch<SetStateAction<ApplicationForm>>
}

/** The legal condition and purpose of a ticked special category. Nothing is preselected. */
function DeclarationFields({ form, category, issues, onChange }: DeclarationFieldsProps) {
  const declaration = form.declarations.find((item) => item.category === category)
  if (!declaration) return null
  return (
    <div className="mt-[10px] ml-[24px] flex flex-col gap-[12px]">
      <InputSelection
        label={category === 'criminal_records' ? 'Art. 10 condition' : 'Art. 9 condition'}
        required
        placeholder="Choose a condition"
        options={legalConditionsFor(category).map((option) => ({ ...option }))}
        value={declaration.legalCondition}
        errorText={issues?.legalCondition}
        onChange={(value) =>
          onChange((current) =>
            updateDeclaration(current, category, {
              legalCondition: Array.isArray(value) ? (value[0] ?? '') : value,
            }),
          )
        }
      />
      <TextInput
        label={`Purpose (${PURPOSE_MAX_LENGTH} characters max)`}
        required
        placeholder="Why is this data collected?"
        value={declaration.purpose}
        errorText={issues?.purpose}
        onChange={(event) =>
          onChange((current) =>
            updateDeclaration(current, category, {
              purpose: [...event.target.value].slice(0, PURPOSE_MAX_LENGTH).join(''),
            }),
          )
        }
      />
    </div>
  )
}
