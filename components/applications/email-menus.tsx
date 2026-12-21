'use client'

import { useState, type KeyboardEvent, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, IconButton, ListItemDefault, ListItemWithIcon } from '@/components/ui'
import {
  FloatingHeader,
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
  FloatingSubHeader,
} from '@/components/ui/floating-input'
import {
  VARIABLES,
  VARIABLE_GROUPS,
  variableDef,
  variablesIn,
  type VariableDef,
  type VariableGroupKey,
} from '@/lib/applications/email-variables'

import type { EmailTemplate } from '@/lib/applications/communications'

/** Figma's menus here are 190px wide (10670:731447, 10670:731779). */
const WIDTH = 190

function groupOf(key: VariableGroupKey) {
  return VARIABLE_GROUPS.find((group) => group.key === key) ?? VARIABLE_GROUPS[0]!
}

/** A variable's name out of its group, for search results: "Interviewer name". */
function longLabel(def: VariableDef): string {
  if (def.group === 'candidate' || def.group === 'job') return def.label
  return `${groupOf(def.group).label} ${def.label.toLowerCase()}`
}

function matches(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.trim().toLowerCase())
}

interface VariablesMenuProps {
  onPick: (key: string) => void
  /** From a typed `/`: the templates come first. */
  templates?: ReadonlyArray<EmailTemplate>
  onTemplate?: (template: EmailTemplate) => void
}

/**
 * Figma's Add variable menu (10670:731779): a small underlined sub-header, a
 * search, and the six groups; a group with more than one opens its own list
 * (Candidate Name, 10670:731811). With `templates` (typed `/`, not drawn in
 * Figma) the templates sit above them.
 */
function VariablesMenu({ onPick, templates, onTemplate }: VariablesMenuProps): ReactElement {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<VariableGroupKey | null>(null)
  const searching = query.trim() !== ''

  function onKeys(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'ArrowLeft' && open) {
      event.preventDefault()
      setOpen(null)
    }
  }

  if (open) {
    const group = groupOf(open)
    return (
      <FloatingInput
        key={open}
        width={WIDTH}
        header={
          <FloatingHeader
            size="small"
            navigation="back"
            title={group.label}
            onNavigate={() => setOpen(null)}
          />
        }
        listProps={{ 'aria-label': group.label }}
        onKeyDown={onKeys}
      >
        <FloatingInputSection>
          {variablesIn(open).map((def) => (
            <ListItemDefault
              key={def.key}
              size={32}
              mainText={def.label}
              onClick={() => onPick(def.key)}
            />
          ))}
        </FloatingInputSection>
      </FloatingInput>
    )
  }

  const shownTemplates = (templates ?? []).filter((template) => matches(template.name, query))
  const found = VARIABLES.filter((def) => matches(longLabel(def), query))

  return (
    <FloatingInput
      key="groups"
      width={WIDTH}
      subHeader={
        <FloatingSubHeader size="small" underline>
          Add variable
        </FloatingSubHeader>
      }
      search={
        <FloatingInputSearch
          placeholder="Search…"
          aria-label="Search variables"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      }
      listProps={{ 'aria-label': 'Add variable' }}
      onKeyDown={onKeys}
    >
      {templates && shownTemplates.length > 0 ? (
        <FloatingInputSection title="Templates" border>
          {shownTemplates.slice(0, searching ? undefined : 3).map((template) => (
            <ListItemDefault
              key={template.id}
              size={32}
              icon={<DashboardIcon name="envelope-solid" size={14} />}
              iconSize={14}
              mainText={template.name}
              onClick={() => onTemplate?.(template)}
            />
          ))}
        </FloatingInputSection>
      ) : null}
      <FloatingInputSection>
        {searching ? (
          found.length ? (
            found.map((def) => (
              <ListItemDefault
                key={def.key}
                size={32}
                icon={<DashboardIcon name={groupOf(def.group).icon} size={14} />}
                iconSize={14}
                mainText={longLabel(def)}
                onClick={() => onPick(def.key)}
              />
            ))
          ) : (
            <ListItemDefault size={32} mainText="No matches" disabled />
          )
        ) : (
          VARIABLE_GROUPS.map((group) => {
            const defs = variablesIn(group.key)
            const only = defs.length === 1 ? defs[0] : undefined
            return only ? (
              <ListItemDefault
                key={group.key}
                size={32}
                icon={<DashboardIcon name={group.icon} size={14} />}
                iconSize={14}
                mainText={group.label}
                onClick={() => onPick(only.key)}
              />
            ) : (
              <ListItemWithIcon
                key={group.key}
                size={32}
                icon={<DashboardIcon name={group.icon} size={14} />}
                mainText={group.label}
                trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
                onClick={() => setOpen(group.key)}
              />
            )
          })
        )}
      </FloatingInputSection>
    </FloatingInput>
  )
}

interface TemplatesMenuProps {
  templates: ReadonlyArray<EmailTemplate>
  /** Ids used last, newest first. */
  recent: ReadonlyArray<string>
  onPick: (template: EmailTemplate) => void
  onSeeAll: () => void
  /** Left out when there is nothing written to save. */
  onSaveAs?: () => void
}

/**
 * Figma's Templates menu (10670:731447): a search, the three used last under
 * "Recently used", then See all templates and Save as template.
 */
function TemplatesMenu({
  templates,
  recent,
  onPick,
  onSeeAll,
  onSaveAs,
}: TemplatesMenuProps): ReactElement {
  const [query, setQuery] = useState('')
  const searching = query.trim() !== ''
  const byRecent = [...templates].sort((a, b) => {
    const at = recent.indexOf(a.id)
    const bt = recent.indexOf(b.id)
    return (at < 0 ? Infinity : at) - (bt < 0 ? Infinity : bt)
  })
  const shown = searching
    ? templates.filter((template) => matches(template.name, query))
    : byRecent.slice(0, 3)

  return (
    <FloatingInput
      width={WIDTH}
      search={
        <FloatingInputSearch
          placeholder="Search templates"
          aria-label="Search templates"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      }
      listProps={{ 'aria-label': 'Templates' }}
    >
      <FloatingInputSection title={searching ? undefined : 'Recently used'} border>
        {shown.length ? (
          shown.map((template) => (
            <ListItemDefault
              key={template.id}
              size={32}
              icon={<DashboardIcon name="envelope-solid" size={14} />}
              iconSize={14}
              mainText={template.name}
              onClick={() => onPick(template)}
            />
          ))
        ) : (
          <ListItemDefault
            size={32}
            mainText={searching ? 'No matches' : 'No templates yet'}
            disabled
          />
        )}
      </FloatingInputSection>
      <FloatingInputSection>
        <ListItemDefault
          size={32}
          icon={<DashboardIcon name="squares-2x2-solid" size={14} />}
          iconSize={14}
          mainText="See all templates"
          onClick={onSeeAll}
        />
        <ListItemDefault
          size={32}
          icon={<DashboardIcon name="document-plus-solid" size={14} />}
          iconSize={14}
          mainText="Save as template"
          disabled={!onSaveAs}
          onClick={onSaveAs}
        />
      </FloatingInputSection>
    </FloatingInput>
  )
}

interface FallbackPopoverProps {
  variableKey: string
  /** Its fallback so far. */
  initial?: string
  onSave: (fallback: string) => void
  onChangeVariable: () => void
  onRemove: () => void
}

/**
 * Figma's Email/Fallback modal (10333:310506): 294px, 12px in, a field for the
 * fallback with the variable's hint under it, then Change variable, the bin
 * and Save. A field only the writer can fill (Figma's Input) asks for its value.
 */
function FallbackPopover({
  variableKey,
  initial = '',
  onSave,
  onChangeVariable,
  onRemove,
}: FallbackPopoverProps): ReactElement {
  const def = variableDef(variableKey)
  const [value, setValue] = useState(initial)
  const title = def?.input ? 'Add input' : 'Add fallback'
  const icon = def ? groupOf(def.group).icon.replace(/-solid$/, '-outline') : 'code-bracket-outline'

  return (
    <div
      role="dialog"
      aria-label={`${title} for ${variableKey}`}
      className="flex w-[294px] flex-col gap-[18px] rounded-sm-8 bg-bg-secondary p-[12px] shadow-slots-small outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
    >
      <form
        className="flex flex-col gap-[8px]"
        onSubmit={(event) => {
          event.preventDefault()
          onSave(value)
        }}
      >
        <label
          htmlFor={`fallback-${variableKey}`}
          className="text-body-xs leading-19_2 font-medium text-text-primary"
        >
          {title}
        </label>
        <FloatingInputSearch
          id={`fallback-${variableKey}`}
          prefixIconName={icon}
          placeholder="…"
          aria-label={title}
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <p className="pl-[3px] text-body-xs leading-19_2 text-text-light">
          {def?.hint ?? 'What to write in its place'}
        </p>
      </form>
      <div className="flex items-center justify-between">
        <Button
          variant="secondary"
          size="sm"
          iconPrefix={<DashboardIcon name="arrows-right-left-solid" size={14} />}
          onClick={onChangeVariable}
        >
          Change variable
        </Button>
        <div className="flex items-center gap-[6px]">
          <IconButton
            variant="tertiary"
            size="sm"
            aria-label="Remove variable"
            tooltip="Remove"
            onClick={onRemove}
            icon={<DashboardIcon name="trash-outline" size={14} />}
          />
          <Button variant="primary" size="sm" onClick={() => onSave(value)}>
            Save
          </Button>
        </div>
      </div>
    </div>
  )
}

export { FallbackPopover, TemplatesMenu, VariablesMenu }
