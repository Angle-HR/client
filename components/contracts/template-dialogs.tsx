'use client'

import { useMemo, useRef, useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, underOrOver, type AnchorRect } from '@/components/jobs/floating'
import {
  Avatar,
  Button,
  Chip,
  ListItemSelected,
  Modal,
  ModalActions,
  RadioButton,
  TableCell,
  TableRow,
  TableTitle,
  TextButton,
  TextInput,
  getInitials,
} from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { TEMPLATE_SORTS, searchTemplates, sortTemplates } from '@/lib/contracts/templates'
import { colourFor } from '@/lib/jobs/api'

import type { ContractTemplate, TemplateSort } from '@/lib/contracts/templates'

const NAME_MAX = 50
const COLUMN = 130

/** Choose a template (Figma 11311:255464): search, a sort, and the templates to pick one of. */
function ChooseTemplateDialog({
  templates,
  currentId,
  onChoose,
  onClose,
}: {
  templates: ReadonlyArray<ContractTemplate>
  currentId: string
  onChoose: (template: ContractTemplate) => void
  onClose: () => void
}): ReactElement {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<TemplateSort>('most')
  const [chosenId, setChosenId] = useState(currentId)
  const [menu, setMenu] = useState<AnchorRect | null>(null)
  const sortRef = useRef<HTMLButtonElement>(null)
  const shown = useMemo(
    () => sortTemplates(searchTemplates(templates, query), sort),
    [templates, query, sort],
  )
  const chosen = shown.find((template) => template.id === chosenId)

  return (
    <Modal
      open
      width={700}
      gap={28}
      title="Choose a template"
      icon={<DashboardIcon name="squares-2x2-solid" size={14} />}
      onClose={onClose}
    >
      <div className="flex flex-col gap-[16px]">
        <div className="flex items-center justify-between gap-[16px]">
          <div className="w-[240px]">
            <TextInput
              size="md"
              showLabel={false}
              aria-label="Search templates"
              placeholder="Search templates"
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
            ref={sortRef}
            size="md"
            wrapped
            underline="never"
            aria-haspopup="listbox"
            aria-expanded={menu !== null}
            iconLeft={<DashboardIcon name="bars-arrow-up-solid" size={11} />}
            iconLeftSize={11}
            iconRight={<DashboardIcon name="chevron-down-solid" size={10} />}
            iconRightSize={10}
            onClick={(event) => setMenu(menu ? null : event.currentTarget.getBoundingClientRect())}
          >
            {TEMPLATE_SORTS.find((option) => option.value === sort)?.label}
          </TextButton>
        </div>
        <div
          role="listbox"
          aria-label="Contract templates"
          className="flex h-[261px] flex-col overflow-y-auto"
        >
          {shown.map((template) => {
            const selected = template.id === chosenId
            return (
              <TableRow
                key={template.id}
                as="button"
                layout="short"
                role="option"
                aria-selected={selected}
                selected={selected}
                onClick={() => setChosenId(template.id)}
                onDoubleClick={() => onChoose(template)}
                className="w-full cursor-pointer"
              >
                <span className="flex h-full min-w-0 flex-1 items-center gap-[4px]">
                  <span
                    aria-hidden="true"
                    className={`inline-flex size-[22px] shrink-0 items-center justify-center ${selected ? 'text-text-blue-accent' : 'text-transparent'}`}
                  >
                    <DashboardIcon name="check-circle-solid" size={14} />
                  </span>
                  <TableTitle width="hug">{template.name}</TableTitle>
                  {template.about ? (
                    <Chip
                      fill="transparent"
                      tone="secondary"
                      withIcon={false}
                      label={template.about}
                    />
                  ) : null}
                </span>
                <TableCell as="span" width={COLUMN}>
                  {template.ownerName ? (
                    <Chip
                      fill="transparent"
                      label={template.ownerName.split(' ')[0] ?? ''}
                      icon={
                        <Avatar
                          size={14}
                          type="initials"
                          colour={colourFor(template.ownerId || template.ownerName)}
                          text={getInitials(template.ownerName, 1)}
                          aria-hidden="true"
                        />
                      }
                    />
                  ) : null}
                </TableCell>
                <TableCell as="span" width={COLUMN}>
                  <Chip
                    fill="transparent"
                    withIcon={false}
                    label={template.visibility === 'me' ? 'Just me' : 'Everyone'}
                  />
                </TableCell>
              </TableRow>
            )
          })}
          {shown.length === 0 ? (
            <p className="m-auto text-body-s text-text-tertiary">
              {templates.length ? `No results found for "${query.trim()}"` : 'No templates yet'}
            </p>
          ) : null}
        </div>
        <TextButton
          size="md"
          href="/dashboard/settings/hiring"
          target="_blank"
          className="self-end"
          iconRight={<DashboardIcon name="arrow-top-right-on-square-outline" size={10} />}
          iconRightSize={10}
        >
          Templates table
        </TextButton>
      </div>
      <ModalActions>
        <Button variant="primary" size="md" onClick={onClose}>
          Back
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          disabled={!chosen}
          onClick={() => chosen && onChoose(chosen)}
        >
          Continue
        </Button>
      </ModalActions>
      {menu ? (
        <Floating
          anchor={menu}
          place={(size) => underOrOver(menu, size, { left: menu.right - size.width })}
          inside={[sortRef]}
          returnFocus={() => sortRef.current}
          onClose={() => setMenu(null)}
        >
          <FloatingInput width={146} listProps={{ 'aria-label': 'Sort templates' }}>
            <FloatingInputSection>
              {TEMPLATE_SORTS.map((option) => (
                <ListItemSelected
                  key={option.value}
                  mainText={option.label}
                  selected={option.value === sort}
                  onClick={() => {
                    setSort(option.value)
                    setMenu(null)
                  }}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </Modal>
  )
}

/** Save as template (Figma 11311:255464): its name and who can use it. */
function SaveContractTemplateDialog({
  suggested,
  isFile,
  saving,
  error,
  onSave,
  onClose,
}: {
  suggested: string
  /** An uploaded file, not words. */
  isFile: boolean
  saving: boolean
  error?: string
  onSave: (name: string, visibility: 'me' | 'everyone') => void
  onClose: () => void
}): ReactElement {
  const [name, setName] = useState(suggested.slice(0, NAME_MAX))
  const [visibility, setVisibility] = useState<'me' | 'everyone'>('me')
  const [tried, setTried] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const problem =
    name.trim().length > NAME_MAX
      ? 'Character limit exceeded'
      : tried && !name.trim()
        ? 'Enter a template name'
        : undefined
  return (
    <Modal
      open
      width={500}
      gap={28}
      title="Save as template"
      icon={<DashboardIcon name="document-plus-solid" size={14} />}
      initialFocus={nameRef}
      onClose={onClose}
    >
      <TextInput
        ref={nameRef}
        label="Template name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        showHelper
        helperText="Max of 50 characters"
        errorText={problem}
      />
      <fieldset className="flex flex-col gap-[10px]">
        <legend className="mb-[10px] text-body-s leading-19_5 font-medium text-text-secondary">
          Who can use this
        </legend>
        <RadioButton
          name="contract-template-visibility"
          label="Just me"
          checked={visibility === 'me'}
          onChange={() => setVisibility('me')}
        />
        <RadioButton
          name="contract-template-visibility"
          label="Everyone on the team"
          checked={visibility === 'everyone'}
          onChange={() => setVisibility('everyone')}
        />
      </fieldset>
      <p className="text-body-xs leading-19_2 text-text-tertiary">
        {/* Figma has only the second, which isn't so for a file. */}
        {isFile
          ? '** Saves the file and where its fields are. Anything written in the file is saved too.'
          : '** Saves the body only. Subject and signature aren’t saved.'}
      </p>
      {error ? (
        <p role="alert" className="text-body-s text-text-error">
          {error}
        </p>
      ) : null}
      <ModalActions>
        <Button variant="primary" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          loading={saving}
          onClick={() => {
            setTried(true)
            if (name.trim() && name.trim().length <= NAME_MAX) onSave(name.trim(), visibility)
          }}
        >
          Save template
        </Button>
      </ModalActions>
    </Modal>
  )
}

export { ChooseTemplateDialog, SaveContractTemplateDialog }
