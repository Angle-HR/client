'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
} from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  FLYOUT_AIM_MS,
  headingInto,
  sideListSide,
  usePointerTrail,
} from '@/components/jobs/floating'
import { Button, IconButton, ListItemDefault, ListItemWithIcon } from '@/components/ui'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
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
 * Figma's Add variable menu (10670:731779): a search, and the six groups under
 * their title. Figma has the title above the search; it moved down because the
 * templates come between them (the user's call, 22 Dec); a group with more than one opens its own list
 * (Candidate Name, 10670:731811). With `templates` (typed `/`, not drawn in
 * Figma) the templates sit above them.
 */
/** The id of a group's row, so a pointer over it can tell which group it is. */
const GROUP_ROW = 'variable-group-'

function VariablesMenu({ onPick, templates, onTemplate }: VariablesMenuProps): ReactElement {
  const [query, setQuery] = useState('')
  // The group whose list is open beside the menu, and the middle of its row
  // from the menu's top. Not in Figma, where the group's list replaces the
  // menu (10670:731811): it opens beside it as the pointer reaches the row,
  // as the Filter's lists do (the user's call, 29 Dec).
  const [open, setOpen] = useState<{ key: VariableGroupKey; rowMiddle: number } | null>(null)
  // Bumped by a click or Enter on a row, to move focus into its list.
  const [focusSide, setFocusSide] = useState(0)
  const sideRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const trail = usePointerTrail()
  const searching = query.trim() !== ''
  const cancelTimer = () => clearTimeout(timer.current)
  useEffect(() => cancelTimer, [])

  function openGroup(key: VariableGroupKey, row: HTMLElement) {
    cancelTimer()
    if (open?.key === key) return
    const panelTop = row.closest('[data-floating-panel]')?.getBoundingClientRect().top ?? 0
    const rect = row.getBoundingClientRect()
    setOpen({ key, rowMiddle: rect.top - panelTop + rect.height / 2 })
  }

  // Reaching a group's row opens its list; another row closes it. A pointer
  // on its way into the open list holds it for FLYOUT_AIM_MS.
  function followPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') return
    const { from, to } = trail(event)
    const row = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]')
    if (!row) return
    const key = row.id.startsWith(GROUP_ROW)
      ? (row.id.slice(GROUP_ROW.length) as VariableGroupKey)
      : null
    cancelTimer()
    if (key && open?.key === key) return
    const change = () => (key ? openGroup(key, row) : setOpen(null))
    const box = sideRef.current?.getBoundingClientRect()
    if (open && box && headingInto(from, to, box)) timer.current = setTimeout(change, FLYOUT_AIM_MS)
    else change()
  }

  // Before it paints: its first row level with the row that opened it, on
  // the side of the menu with room for it.
  useLayoutEffect(() => {
    const box = sideRef.current
    if (!box || !open) return
    const first = box.querySelector('[role="option"]')?.getBoundingClientRect()
    const firstMiddle = first ? first.top - box.getBoundingClientRect().top + first.height / 2 : 0
    box.style.top = `${open.rowMiddle - firstMiddle}px`
    const panel = box.parentElement?.querySelector('[data-floating-panel]')?.getBoundingClientRect()
    const side = panel ? sideListSide(panel, box.offsetWidth) : 'right'
    box.style.left = side === 'right' ? '100%' : ''
    box.style.right = side === 'left' ? '100%' : ''
    const rect = box.getBoundingClientRect()
    const over = rect.bottom - (window.innerHeight - 8)
    if (over > 0) box.style.top = `${open.rowMiddle - firstMiddle - Math.min(over, rect.top - 8)}px`
  }, [open])

  useEffect(() => {
    if (!focusSide) return
    sideRef.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus()
  }, [focusSide])

  function onSideKeys(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    const key = open?.key
    setOpen(null)
    if (key) document.getElementById(`${GROUP_ROW}${key}`)?.focus()
  }

  const shownTemplates = (templates ?? []).filter((template) => matches(template.name, query))
  const found = VARIABLES.filter((def) => matches(longLabel(def), query))

  return (
    <div className="relative" onPointerLeave={cancelTimer}>
      <FloatingInput
        key="groups"
        width={WIDTH}
        search={
          <FloatingInputSearch
            placeholder="Search…"
            aria-label="Search variables"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setOpen(null)
            }}
          />
        }
        listProps={{ 'aria-label': 'Add variable' }}
        onPointerMove={followPointer}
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
        <FloatingInputSection title="Add variable">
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
                  id={`${GROUP_ROW}${group.key}`}
                  size={32}
                  icon={<DashboardIcon name={group.icon} size={14} />}
                  mainText={group.label}
                  trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
                  state={open?.key === group.key ? 'hover' : undefined}
                  onClick={(event) => {
                    openGroup(group.key, event.currentTarget)
                    setFocusSide((count) => count + 1)
                  }}
                />
              )
            })
          )}
        </FloatingInputSection>
      </FloatingInput>
      {open ? (
        // Boxless: it stops a pending switch once the pointer is in the list.
        // Placed before it paints (see the layout effect above).
        <div ref={sideRef} className="absolute top-0" onPointerEnter={cancelTimer}>
          <FloatingInput
            key={open.key}
            width={WIDTH}
            listProps={{ 'aria-label': groupOf(open.key).label }}
            onKeyDown={onSideKeys}
          >
            <FloatingInputSection>
              {variablesIn(open.key).map((def) => (
                <ListItemDefault
                  key={def.key}
                  size={32}
                  mainText={def.label}
                  onClick={() => onPick(def.key)}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </div>
      ) : null}
    </div>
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

  // It is hidden while it's being placed, and can't take focus then: without
  // the next frame's try, the words went into the field that had it before.
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    field.current?.focus({ preventScroll: true })
    const frame = requestAnimationFrame(() => field.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [])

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
          ref={field}
          id={`fallback-${variableKey}`}
          prefixIconName={icon}
          placeholder="…"
          aria-label={title}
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
