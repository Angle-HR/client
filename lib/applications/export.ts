import { marketName } from '@/lib/markets'

import type { Applicant } from './api'
import type { PipelineStage } from './pipeline'

type ExportFormat = 'csv' | 'json'

/**
 * A cell of the file. Candidates write most of these themselves, and a
 * spreadsheet runs a cell that starts like a formula, so those get a leading
 * apostrophe, which it shows as plain text.
 */
function csvCell(value: string): string {
  const text = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Candidates as a file, in the order given: what the list shows of each. */
function exportCandidates(
  rows: ReadonlyArray<Applicant>,
  stages: ReadonlyArray<PipelineStage>,
  format: ExportFormat,
): string {
  const stageName = new Map(stages.map((stage) => [stage.id, stage.name]))
  const items = rows.map((row) => ({
    name: row.name,
    email: row.email,
    stage: stageName.get(row.stageId) ?? '',
    appliedOn: row.submittedAt.slice(0, 10),
    location: row.country ? marketName(row.country) : '',
    experience: row.experience,
    company: row.company,
    links: row.links.map((link) => link.url),
  }))
  if (format === 'json') return JSON.stringify(items, null, 2)
  const header = 'Name,Email,Stage,Applied on,Location,Experience,Company,Links'
  const lines = items.map(({ links, ...item }) =>
    [...Object.values(item), links.join(' ')].map(csvCell).join(','),
  )
  return [header, ...lines].join('\n')
}

export { exportCandidates }
export type { ExportFormat }
