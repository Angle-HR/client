import { CONTRACT_TYPES, toContractFile } from './contract'

import type { ApiContractDocument, ContractDocument, ContractField, ContractFile } from './contract'

/** Contract templates: the API's offer templates (name and body), with what Figma's list shows (11311:255464). */

interface ApiContractTemplate {
  id?: string
  name?: string
  body?: string
  updated_at?: string
  /** The rest is not in the API yet. */
  created_at?: string
  last_used_at?: string
  uses?: number
  department?: string
  contract_type?: string
  owner_id?: string
  owner_name?: string
  visibility?: string
  fields?: ContractField[]
  /** One saved from an uploaded file, which has no words of its own. */
  file?: ApiContractDocument['file']
}

/** What a contract is saved as. */
interface ContractTemplateBody {
  name: string
  body: string
  visibility: 'me' | 'everyone'
  /** For an uploaded file: it, and where its fields are. Not in the API yet, so only sent for one. */
  file_id?: string
  fields?: ContractField[]
}

interface ContractTemplate {
  id: string
  name: string
  body: string
  /** `Design · Part-time`, whatever of it is known. */
  about: string
  ownerId: string
  ownerName: string
  visibility: 'me' | 'everyone'
  createdAt: string
  lastUsedAt: string
  uses: number
  fields: ContractField[]
  file: ContractFile | null
}

type TemplateSort = 'most' | 'recent' | 'created' | 'name'

const TEMPLATE_SORTS: ReadonlyArray<{ value: TemplateSort; label: string }> = [
  { value: 'most', label: 'Most used' },
  { value: 'recent', label: 'Recently used' },
  { value: 'created', label: 'Recently created' },
  { value: 'name', label: 'Name (A–Z)' },
]

function toContractTemplate(row: ApiContractTemplate): ContractTemplate {
  const type = CONTRACT_TYPES.find((option) => option.value === row.contract_type)?.label
  return {
    id: row.id ?? '',
    name: row.name ?? '',
    body: row.body ?? '',
    about: [row.department, type].filter(Boolean).join(' · '),
    ownerId: row.owner_id ?? '',
    ownerName: row.owner_name ?? '',
    visibility: row.visibility === 'me' ? 'me' : 'everyone',
    createdAt: row.created_at ?? row.updated_at ?? '',
    lastUsedAt: row.last_used_at ?? '',
    uses: row.uses ?? 0,
    fields: row.fields ?? [],
    file: row.file ? toContractFile(row.file) : null,
  }
}

function sortTemplates(
  templates: ReadonlyArray<ContractTemplate>,
  by: TemplateSort,
): ContractTemplate[] {
  const byName = (a: ContractTemplate, b: ContractTemplate) => a.name.localeCompare(b.name)
  const order: Record<TemplateSort, (a: ContractTemplate, b: ContractTemplate) => number> = {
    most: (a, b) => b.uses - a.uses,
    recent: (a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt),
    created: (a, b) => b.createdAt.localeCompare(a.createdAt),
    name: byName,
  }
  return [...templates].sort((a, b) => order[by](a, b) || byName(a, b))
}

function searchTemplates(
  templates: ReadonlyArray<ContractTemplate>,
  query: string,
): ContractTemplate[] {
  const text = query.trim().toLowerCase()
  return templates.filter(
    (template) =>
      template.name.toLowerCase().includes(text) || template.about.toLowerCase().includes(text),
  )
}

/** The last few used, newest first. */
function recentTemplates(
  templates: ReadonlyArray<ContractTemplate>,
  count = 3,
): ContractTemplate[] {
  return sortTemplates(
    templates.filter((template) => template.lastUsedAt),
    'recent',
  ).slice(0, count)
}

function templateBody(
  document: ContractDocument,
  name: string,
  visibility: ContractTemplateBody['visibility'],
): ContractTemplateBody {
  return document.file
    ? { name, body: '', visibility, file_id: document.file.id, fields: document.fields }
    : { name, body: document.body, visibility }
}

/** The template's words with this offer's: `{{full_name}}` and the like. An unknown one stays to be seen. */
function documentFrom(
  template: ContractTemplate,
  values: Readonly<Record<string, string>>,
): ContractDocument {
  return {
    source: template.file ? 'upload' : 'template',
    templateId: template.id,
    body: template.body.replace(
      /\{\{\s*([a-z_]+)\s*\}\}/g,
      (whole, key: string) => values[key] || whole,
    ),
    file: template.file,
    fields: template.fields.map((field) => ({ ...field })),
  }
}

export {
  TEMPLATE_SORTS,
  documentFrom,
  recentTemplates,
  searchTemplates,
  sortTemplates,
  templateBody,
  toContractTemplate,
}
export type { ApiContractTemplate, ContractTemplate, ContractTemplateBody, TemplateSort }
