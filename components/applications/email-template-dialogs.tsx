'use client'

import { useMemo, useRef, useState, type ReactElement } from 'react'

import { StageAvatar } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor } from '@/components/jobs/floating'
import {
  Button,
  Chip,
  InputSelection,
  ListItemSelected,
  Modal,
  ModalActions,
  RadioButton,
  TableCell,
  TableRow,
  TableTitle,
  TextButton,
  TextInput,
} from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'

import type { AnchorRect } from '@/components/jobs/floating'
import type { EmailTemplate, TemplateVisibility } from '@/lib/applications/communications'
import type { StageKind } from '@/lib/applications/pipeline'

/** Figma's limit under Template name (10670:732592). */
const NAME_MAX = 50
/** Figma's "All Stages": the template is for every stage. */
const ALL_STAGES = 'all'

/** One stage a template can be for: a kind, named as this job names it. */
interface TemplateStage {
  kind: StageKind
  name: string
}

const VISIBILITY_LABEL: Record<TemplateVisibility, string> = {
  me: 'Just me',
  everyone: 'Everyone',
}

interface SaveTemplateValues {
  name: string
  stages: string[]
  visibility: TemplateVisibility
}

interface SaveTemplateDialogProps {
  stages: ReadonlyArray<TemplateStage>
  saving?: boolean
  error?: string
  onSave: (values: SaveTemplateValues) => void
  onClose: () => void
}

/**
 * Figma's Save as template (10670:732592): a name (50 characters), the stages
 * it is for, and who can use it. Leaving with anything filled in asks first
 * (Discard template?, 10670:732728). Its errors are Figma's (10670:733053).
 */
function SaveTemplateDialog({
  stages,
  saving = false,
  error,
  onSave,
  onClose,
}: SaveTemplateDialogProps): ReactElement {
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [visibility, setVisibility] = useState<TemplateVisibility>('everyone')
  const [tried, setTried] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  const tooLong = name.trim().length > NAME_MAX
  const nameError = tooLong
    ? 'Character limit exceeded'
    : tried && !name.trim()
      ? 'Enter a template name'
      : undefined
  const stagesError =
    tried && picked.length === 0 ? 'Select stages where this template can be used' : undefined
  const touched = name.trim() !== '' || picked.length > 0 || visibility !== 'everyone'

  const options = [
    ...stages.map((stage) => ({
      value: stage.kind,
      label: stage.name,
      icon: <StageAvatar kind={stage.kind} />,
    })),
    {
      value: ALL_STAGES,
      label: 'All Stages',
      icon: (
        <span className="inline-flex size-[14px] items-center justify-center text-text-secondary">
          <DashboardIcon name="check-solid" size={12} />
        </span>
      ),
    },
  ]

  function close(): void {
    if (touched && !saving) setLeaving(true)
    else onClose()
  }

  function submit(): void {
    setTried(true)
    if (!name.trim() || tooLong || picked.length === 0) return
    // All Stages stands for the rest.
    const stagesToSave = picked.includes(ALL_STAGES) ? [ALL_STAGES] : picked
    onSave({ name: name.trim(), stages: stagesToSave, visibility })
  }

  if (leaving) {
    return (
      <Modal open width={400} gap={28} title="Discard template?" onClose={() => setLeaving(false)}>
        <p className="text-body-s leading-19_5 font-medium text-text-secondary">
          Your template name and settings will be lost.
        </p>
        <ModalActions>
          <Button variant="primary" size="md" onClick={() => setLeaving(false)}>
            Keep editing
          </Button>
          <Button variant="primary" accent="red" size="md" onClick={onClose}>
            Discard
          </Button>
        </ModalActions>
      </Modal>
    )
  }

  return (
    <Modal
      open
      width={500}
      gap={24}
      title="Save as template"
      icon={<DashboardIcon name="document-plus-solid" size={14} />}
      initialFocus={nameRef}
      onClose={close}
    >
      <TextInput
        ref={nameRef}
        label="Template name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        helperText="Max of 50 characters"
        errorText={nameError}
      />
      <InputSelection
        label="Stages"
        placeholder="Select stages"
        multiple
        options={options}
        value={picked}
        onChange={(next) => setPicked(Array.isArray(next) ? next : [next])}
        errorText={stagesError}
      />
      <fieldset className="flex flex-col gap-[10px]">
        <legend className="mb-[10px] text-body-s leading-19_5 font-medium text-text-secondary">
          Who can use this
        </legend>
        <RadioButton
          name="template-visibility"
          label="Only me"
          checked={visibility === 'me'}
          onChange={() => setVisibility('me')}
        />
        <RadioButton
          name="template-visibility"
          label="Everyone on the team"
          checked={visibility === 'everyone'}
          onChange={() => setVisibility('everyone')}
        />
      </fieldset>
      <p className="text-body-xs leading-19_2 text-text-tertiary">
        Saves subject and body. Signature isn’t included.
      </p>
      {error ? (
        <p role="alert" className="text-body-s text-text-error">
          {error}
        </p>
      ) : null}
      <ModalActions>
        <Button variant="primary" size="md" onClick={close}>
          Cancel
        </Button>
        <Button variant="primary" accent="blue" size="md" loading={saving} onClick={submit}>
          Save template
        </Button>
      </ModalActions>
    </Modal>
  )
}

/** The stage a template's row shows: its first, by this job's name for it. */
function stageChip(
  template: EmailTemplate,
  stages: ReadonlyArray<TemplateStage>,
): ReactElement | null {
  const first = template.stages[0]
  if (!first) return null
  if (first === ALL_STAGES) return <Chip fill="transparent" withIcon={false} label="All Stages" />
  const stage = stages.find((item) => item.kind === first)
  if (!stage) return null
  return <Chip fill="transparent" label={stage.name} icon={<StageAvatar kind={stage.kind} />} />
}

type VisibilityFilter = 'all' | TemplateVisibility

interface AllTemplatesDialogProps {
  templates: ReadonlyArray<EmailTemplate>
  stages: ReadonlyArray<TemplateStage>
  onUse: (template: EmailTemplate) => void
  onClose: () => void
}

/**
 * Figma's Email Templates (10670:732211): search, a Stages filter, All / Just
 * me / Everyone, the templates as short rows, and the chosen one's text on
 * the right. Manage templates has no page yet.
 */
function AllTemplatesDialog({
  templates,
  stages,
  onUse,
  onClose,
}: AllTemplatesDialogProps): ReactElement {
  const [query, setQuery] = useState('')
  const [who, setWho] = useState<VisibilityFilter>('all')
  const [stageFilter, setStageFilter] = useState<string[]>([])
  const [stageMenu, setStageMenu] = useState<AnchorRect | null>(null)
  const [chosenId, setChosenId] = useState<string | null>(templates[0]?.id ?? null)

  const shown = useMemo(
    () =>
      templates.filter((template) => {
        if (who !== 'all' && template.visibility !== who) return false
        if (
          stageFilter.length &&
          !template.stages.some((stage) => stage === ALL_STAGES || stageFilter.includes(stage))
        ) {
          return false
        }
        const q = query.trim().toLowerCase()
        return (
          !q ||
          template.name.toLowerCase().includes(q) ||
          template.subject.toLowerCase().includes(q)
        )
      }),
    [templates, who, stageFilter, query],
  )
  const chosen = shown.find((template) => template.id === chosenId) ?? null

  return (
    <Modal
      open
      width={820}
      gap={28}
      title="Email Templates"
      icon={<DashboardIcon name="squares-2x2-solid" size={14} />}
      onClose={onClose}
    >
      <div className="flex h-[381px] gap-[24px]">
        <div className="flex min-w-0 flex-1 flex-col gap-[16px]">
          <div className="flex flex-col gap-[14px]">
            <div className="flex items-center gap-[24px]">
              <div className="min-w-0 flex-1">
                <TextInput
                  size="md"
                  showLabel={false}
                  aria-label="Search templates"
                  placeholder="Search templates…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  showPrefixIcon
                  prefixIcon={
                    <span className="inline-flex text-text-input-placeholder">
                      <DashboardIcon name="magnifying-glass-outline" size={14} />
                    </span>
                  }
                />
              </div>
              <TextButton
                size="md"
                wrapped
                underline="never"
                aria-haspopup="listbox"
                aria-expanded={stageMenu !== null}
                iconLeft={<DashboardIcon name="bars-arrow-up-solid" size={11} />}
                iconLeftSize={11}
                iconRight={<DashboardIcon name="chevron-down-solid" size={10} />}
                iconRightSize={10}
                onClick={(event) =>
                  setStageMenu(toAnchor(event.currentTarget.getBoundingClientRect()))
                }
              >
                {stageFilter.length ? `Stages · ${stageFilter.length}` : 'Stages'}
              </TextButton>
            </div>
            <div
              role="radiogroup"
              aria-label="Who can use them"
              className="flex items-center gap-[4px]"
            >
              {(['all', 'me', 'everyone'] as const).map((key) => (
                <TextButton
                  key={key}
                  size="md"
                  wrapped
                  underline="never"
                  role="radio"
                  aria-checked={who === key}
                  // Figma draws the chosen one in its hover state.
                  className={who === key ? 'bg-bg-transparent-light text-text-primary!' : ''}
                  onClick={() => setWho(key)}
                >
                  {key === 'all' ? 'All' : VISIBILITY_LABEL[key]}
                </TextButton>
              ))}
            </div>
          </div>
          <div
            role="listbox"
            aria-label="Email templates"
            className="flex min-h-0 flex-1 flex-col overflow-y-auto"
          >
            {shown.length === 0 ? (
              <p className="m-auto text-body-s leading-19_5 text-text-tertiary">
                {templates.length ? `No results found for "${query.trim()}"` : 'No templates yet'}
              </p>
            ) : (
              shown.map((template) => {
                const selected = template.id === chosen?.id
                return (
                  <TableRow
                    key={template.id}
                    as="button"
                    layout="short"
                    role="option"
                    aria-selected={selected}
                    selected={selected}
                    onClick={() => setChosenId(template.id)}
                    onDoubleClick={() => onUse(template)}
                    className="w-full cursor-pointer"
                  >
                    <span className="flex h-full min-w-0 flex-1 items-center gap-[4px]">
                      <TableTitle width="hug">{template.name}</TableTitle>
                      <Chip
                        fill="transparent"
                        tone="secondary"
                        withIcon={false}
                        label={`⋅ ${VISIBILITY_LABEL[template.visibility]}`}
                      />
                    </span>
                    <TableCell as="span" width={130}>
                      {stageChip(template, stages)}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </div>
        </div>
        <div
          aria-label="Template preview"
          className="w-[297px] shrink-0 overflow-y-auto rounded-xs-4 border border-border-transparent-medium bg-bg-light p-[24px]"
        >
          {chosen ? (
            <div className="flex flex-col gap-[10px] text-body-xs leading-19_2 whitespace-pre-wrap text-text-primary">
              {/* Figma shows variables as `{first_name}`. */}
              {chosen.body.replace(/\{\{\s*([A-Za-z0-9_]+)\s*(?:\|[^{}]*)?\}\}/g, '{$1}')}
            </div>
          ) : null}
        </div>
      </div>
      <ModalActions>
        <div className="flex w-full items-center justify-between">
          {/* No page to manage email templates yet. */}
          <Button
            variant="tertiary"
            size="md"
            disabled
            iconPrefix={<DashboardIcon name="information-circle-outline" size={14} />}
          >
            Manage templates
          </Button>
          <div className="flex items-center gap-[10px]">
            <Button variant="primary" size="md" onClick={onClose}>
              Back
            </Button>
            <Button
              variant="primary"
              accent="blue"
              size="md"
              disabled={!chosen}
              onClick={() => chosen && onUse(chosen)}
            >
              Use this template
            </Button>
          </div>
        </div>
      </ModalActions>

      {stageMenu ? (
        <Floating
          anchor={stageMenu}
          onClose={() => setStageMenu(null)}
          place={({ width }) => ({
            top: stageMenu.bottom + 3,
            left: clampLeft(stageMenu.right - width, width),
          })}
        >
          <FloatingInput
            width={190}
            listProps={{ 'aria-label': 'Stages', 'aria-multiselectable': true }}
          >
            <FloatingInputSection>
              {stages.map((stage) => (
                <ListItemSelected
                  key={stage.kind}
                  mainText={stage.name}
                  selected={stageFilter.includes(stage.kind)}
                  onClick={() =>
                    setStageFilter((current) =>
                      current.includes(stage.kind)
                        ? current.filter((item) => item !== stage.kind)
                        : [...current, stage.kind],
                    )
                  }
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </Modal>
  )
}

export { ALL_STAGES, AllTemplatesDialog, SaveTemplateDialog }
export type { SaveTemplateValues, TemplateStage }
