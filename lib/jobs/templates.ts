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

/** Pinned first, then everything else — the order the designer's note sets. Empty groups are dropped. */
function groupTemplates(templates: JobTemplate[]): TemplateGroup[] {
  const groups: TemplateGroup[] = [
    { key: 'pinned', templates: templates.filter((template) => template.pinned) },
    { key: 'others', templates: templates.filter((template) => !template.pinned) },
  ]
  return groups.filter((group) => group.templates.length > 0)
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
  exportTemplates,
  groupTemplates,
  searchTemplates,
  sortTemplates,
}
export type {
  TemplateDetailErrors,
  TemplateDetails,
  JobTemplate,
  TemplateGroup,
  TemplateGroupKey,
  TemplateSort,
}
