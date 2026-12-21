import type { ApiJobBody } from './api-types'
import type { JobEmploymentType, JobManager } from './types'

/**
 * Job templates. Figma: "Job Template and secondary action" (8928:518336).
 * Like jobs, edits live in the query cache.
 */

interface JobTemplate {
  id: string
  title: string
  department: string
  /** Empty when the template does not set one. */
  employmentType: JobEmploymentType | ''
  createdBy: JobManager
  /** What the template is for, as its creator described it. */
  description?: string
  /** Who can use the template. */
  visibility: 'Everyone' | 'Just me'
  timesUsed: number
  /** ISO date (yyyy-mm-dd). */
  lastUsedAt: string
  pinned: boolean
  /** Only the creator may rename or delete a template. */
  ownedByMe: boolean
  /** The job details the template fills in, as the API holds them. */
  details?: ApiJobBody
}

type TemplateGroupKey = 'pinned' | 'others'

interface TemplateGroup {
  key: TemplateGroupKey
  templates: JobTemplate[]
}

type TemplateSort = 'mostUsed' | 'recentlyUsed' | 'recentlyCreated' | 'name'

const TEMPLATE_SORTS: { value: TemplateSort; label: string }[] = [
  { value: 'mostUsed', label: 'Most used' },
  { value: 'recentlyUsed', label: 'Recently used' },
  { value: 'recentlyCreated', label: 'Recently created' },
  { value: 'name', label: 'Name (A–Z)' },
]

/** A sorted copy for the template chooser. "Recently created" keeps list order reversed: new templates are appended. */
function sortTemplates(templates: JobTemplate[], sort: TemplateSort): JobTemplate[] {
  const copy = [...templates]
  switch (sort) {
    case 'mostUsed':
      return copy.sort((a, b) => b.timesUsed - a.timesUsed)
    case 'recentlyUsed':
      return copy.sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt))
    case 'recentlyCreated':
      return copy.reverse()
    case 'name':
      return copy.sort((a, b) => a.title.localeCompare(b.title))
  }
}

/**
 * Copies made in this visit, shown straight after what they were copied from.
 * Figma: "Template Duplicated" puts the copy under its original (8928:542888),
 * and "Templates duplicated" puts the copies under the last of the originals,
 * in the originals' order (8928:570848).
 */
interface TemplatePlacement {
  after: string
  ids: string[]
}

/**
 * Pinned first, then everything else — the order the designer's note sets
 * (8928:518379) — each in the order given. The Templates tab gives them most
 * recently used first, which is how Figma's frames place a template that was
 * just pinned (last of Pinned, 8928:543913) or unpinned (first of Others,
 * 8928:571675). Copies made this visit then move under their originals, when
 * those are in the same group. Empty groups are dropped.
 */
function groupTemplates(
  templates: JobTemplate[],
  placements: readonly TemplatePlacement[] = [],
): TemplateGroup[] {
  const groups: TemplateGroup[] = [
    { key: 'pinned', templates: templates.filter((template) => template.pinned) },
    { key: 'others', templates: templates.filter((template) => !template.pinned) },
  ]
  for (const group of groups) {
    for (const { after, ids } of placements) {
      if (!group.templates.some((template) => template.id === after)) continue
      const moving = ids
        .map((id) => group.templates.find((template) => template.id === id))
        .filter((template): template is JobTemplate => template !== undefined)
      if (moving.length === 0) continue
      const rest = group.templates.filter((template) => !ids.includes(template.id))
      const at = rest.findIndex((template) => template.id === after) + 1
      group.templates = [...rest.slice(0, at), ...moving, ...rest.slice(at)]
    }
  }
  return groups.filter((group) => group.templates.length > 0)
}

/**
 * What the selection bar offers for pinning (Figma's Template Multi Actions,
 * 8928:567794): Pin when none of the selection is pinned, Unpin when all of it
 * is, and neither for a mix.
 */
function pinAction(selected: readonly JobTemplate[]): 'pin' | 'unpin' | null {
  if (selected.length === 0) return null
  if (selected.every((template) => template.pinned)) return 'unpin'
  if (selected.every((template) => !template.pinned)) return 'pin'
  return null
}

/** Figma's Visibility cell: a globe for Everyone, a person for Just me (8914:462970). */
const VISIBILITY_ICON: Record<JobTemplate['visibility'], string> = {
  Everyone: 'globe-alt-solid',
  'Just me': 'user-solid',
}

/** Matches a template's title or department, title matches first. */
function searchTemplates(templates: JobTemplate[], query: string): JobTemplate[] {
  const term = query.trim().toLowerCase()
  if (!term) return templates
  const inTitle = templates.filter((template) => template.title.toLowerCase().includes(term))
  const inDepartment = templates.filter(
    (template) =>
      !template.title.toLowerCase().includes(term) &&
      template.department.toLowerCase().includes(term),
  )
  return [...inTitle, ...inDepartment]
}

function exportTemplates(templates: JobTemplate[], format: 'csv' | 'json'): string {
  const rows = templates.map((template) => ({
    title: template.title,
    department: template.department,
    employmentType: template.employmentType,
    createdBy: template.createdBy.name,
    visibility: template.visibility,
    timesUsed: template.timesUsed,
    lastUsed: template.lastUsedAt,
  }))
  if (format === 'json') return JSON.stringify(rows, null, 2)
  const cell = (value: string | number) => {
    const text = String(value)
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  }
  const header = 'Title,Department,Employment type,Created by,Visibility,Times used,Last used'
  return [header, ...rows.map((row) => Object.values(row).map(cell).join(','))].join('\n')
}

interface TemplateDetails {
  name: string
  description: string
  /** Whether other people in the organisation may use the template. */
  shared: boolean
}

type TemplateDetailErrors = Partial<Record<'name' | 'description', string>>

/**
 * Problems with what was typed into "Save job details as template". The
 * description rule is the dialog's own hint: no special characters, 30 words.
 */
function validateTemplateDetails(
  details: Pick<TemplateDetails, 'name' | 'description'>,
  existingNames: string[],
): TemplateDetailErrors {
  const errors: TemplateDetailErrors = {}
  const name = details.name.trim()
  if (!name) errors.name = 'Enter a name for the template.'
  else if (existingNames.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
    errors.name = 'A template with this name already exists.'
  }

  const description = details.description.trim()
  if (description) {
    if (!/^[\p{L}\p{N}\s.,'’&/()-]+$/u.test(description)) {
      errors.description = 'Remove special characters from the description.'
    } else if (description.split(/\s+/).length > 30) {
      errors.description = 'Keep the description to 30 words or fewer.'
    }
  }
  return errors
}

export {
  validateTemplateDetails,
  TEMPLATE_SORTS,
  VISIBILITY_ICON,
  exportTemplates,
  groupTemplates,
  pinAction,
  searchTemplates,
  sortTemplates,
}
export type {
  TemplatePlacement,
  TemplateDetailErrors,
  TemplateDetails,
  JobTemplate,
  TemplateGroup,
  TemplateGroupKey,
  TemplateSort,
}
