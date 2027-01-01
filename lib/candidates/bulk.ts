import type { CandidateRow } from './api'
import type { PipelineStage, StageKind } from '@/lib/applications/pipeline'

/**
 * People ticked on the Candidates page can be in different jobs, and each job
 * has stages of its own. The built-in ones match by kind, a job's own by name.
 */
type StageName = { kind: StageKind | string; name: string }

const stageKey = ({ kind, name }: StageName): string =>
  kind === 'custom' ? `custom:${name.trim().toLowerCase()}` : kind

/** The stage a job has for this one. */
const stageIn = (stages: ReadonlyArray<PipelineStage>, stage: StageName | null) =>
  stage ? stages.find((own) => stageKey(own) === stageKey(stage)) : undefined

/** The stages every one of these jobs has, in the first one's order. */
function sharedStages(jobs: ReadonlyArray<ReadonlyArray<PipelineStage>>): PipelineStage[] {
  const [first = [], ...rest] = jobs
  return first.filter((stage) => rest.every((stages) => stageIn(stages, stage)))
}

/** The same people by job, in the order they came. */
function byJob<Row extends Pick<CandidateRow, 'jobId'>>(rows: ReadonlyArray<Row>) {
  const jobs = new Map<string, Row[]>()
  for (const row of rows) jobs.set(row.jobId, [...(jobs.get(row.jobId) ?? []), row])
  return jobs
}

export { byJob, sharedStages, stageIn, stageKey }
