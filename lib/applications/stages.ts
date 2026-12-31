import type { ApplicationStatus } from './api'
import type { PipelineStage, StageKind } from './pipeline'

/**
 * The stages are the job's own (`GET /jobs/{id}/stages`): the six every job is
 * seeded with, plus any a company added. A tab, a chip and a Move to option
 * each stand for one of them, by id. Only the glyphs belong to the kind.
 */

/** The tabs of the candidates table: every applicant, or the stage with this id. */
type StageTab = string

const ALL_TAB = 'all'

interface StageTabItem {
  key: StageTab
  label: string
  count: number
}

/**
 * Tab order in the candidates table: All Applicants, then the stages in their
 * order. The design has no Applied tab: what waits there shows under All.
 */
function stageTabs(
  stages: ReadonlyArray<PipelineStage>,
  stageCounts: Record<string, number>,
  total: number,
): StageTabItem[] {
  return [
    { key: ALL_TAB, label: 'All Applicants', count: total },
    ...stages
      .filter((stage) => stage.kind !== 'applied')
      .map((stage) => ({
        key: stage.id,
        label: stage.name,
        count: stageCounts[stage.id] ?? stage.count,
      })),
  ]
}

/** The stage id a tab filters the list by, or undefined for All. */
function stageForTab(tab: StageTab): string | undefined {
  return tab === ALL_TAB ? undefined : tab
}

/** The stage with this id, or undefined while stages load or after one is removed. */
function findStage(
  stages: ReadonlyArray<PipelineStage>,
  id: string | undefined,
): PipelineStage | undefined {
  return id ? stages.find((stage) => stage.id === id) : undefined
}

/** The stage of a kind. Every job has Applied, Hired and Disqualified. */
function stageOfKind(
  stages: ReadonlyArray<PipelineStage>,
  kind: StageKind,
): PipelineStage | undefined {
  return stages.find((stage) => stage.kind === kind)
}

type DisqualifyPlan = { kind: 'review' } | { kind: 'move' }

/** The candidate a stage decision is made for: what the disqualify plan and the toasts need. */
/** Contracts that can still be opened from a row's menu: the others are over. */
const OPEN_CONTRACT: Record<string, string> = {
  draft: 'Edit Draft',
  sent: 'Edit Contract',
  viewed: 'Edit Contract',
  failed: 'Edit Contract',
}

/** The row menu's way to their contract, or null with none to edit (Figma 11311:255349 and 255406). */
function contractAction(offerStatus: string | undefined): string | null {
  return OPEN_CONTRACT[offerStatus ?? ''] ?? null
}

/** What a stage chip can draw: a kind of stage, or an offer that has gone. */
type StageChipKind = StageKind | 'offer_sent'

/** The stage as a chip shows it: Offer says when the offer is with them (Figma 10867:403942). */
function stageChip(
  stage: PipelineStage,
  offerStatus: string | undefined,
): { kind: StageChipKind; name: string } {
  return stage.kind === 'offer' && (offerStatus === 'sent' || offerStatus === 'viewed')
    ? { kind: 'offer_sent', name: `${stage.name} sent` }
    : { kind: stage.kind, name: stage.name }
}

interface CandidateTarget {
  id: string
  name: string
  status: ApplicationStatus
  stageId: string
  /** Only the person who opened a flagged application can decide it. */
  canDecide: boolean
}

/**
 * How an application is disqualified, or null when it cannot be. A flagged one
 * is rejected through its review, and only by the person who opened it last;
 * one still open moves to Disqualified; a decided one never moves.
 */
function disqualifyPlan(status: ApplicationStatus, canDecide: boolean): DisqualifyPlan | null {
  if (status === 'flagged') return canDecide ? { kind: 'review' } : null
  if (status === 'received' || status === 'in_review') return { kind: 'move' }
  return null
}

/** Whether an application at this status can be moved to another stage. */
function canMove(status: ApplicationStatus): boolean {
  return status === 'received' || status === 'in_review'
}

interface MoveOption {
  stage: PipelineStage
  enabled: boolean
}

/**
 * Whether an application that was decided can go back into the pipeline
 * (Figma 11747:1030301): a disqualified one can be restored, and only an admin
 * may move someone back from Hired. One the candidate withdrew stays ended.
 *
 * Not in the API yet: "Hired, Disqualified and Withdrawn are final" there, so
 * it answers these moves with an error, which is shown.
 */
function canReopen(status: ApplicationStatus, isAdmin: boolean): boolean {
  return status === 'rejected' || (status === 'hired' && isAdmin)
}

/**
 * The Move to options for an application: every stage but the one it is in, in
 * order (Figma 11747:1028505). A stage is disabled when the person may not
 * decide, and when the application waits on its review or can't be reopened.
 */
function moveOptionsFor(
  stages: ReadonlyArray<PipelineStage>,
  target: Pick<CandidateTarget, 'status' | 'stageId'>,
  canDecide: boolean,
  isAdmin = false,
): MoveOption[] {
  return stages
    .filter((stage) => stage.id !== target.stageId)
    .map((stage) => ({
      stage,
      enabled:
        canDecide &&
        (stage.kind === 'disqualified'
          ? disqualifyPlan(target.status, true) !== null
          : canMove(target.status) || canReopen(target.status, isAdmin)),
    }))
}

/** The stage after this one, for Shortlist/Advance; Disqualified is never the next step. */
function stageAfter(
  stages: ReadonlyArray<PipelineStage>,
  stageId: string | undefined,
): PipelineStage | undefined {
  const at = stages.findIndex((stage) => stage.id === stageId)
  if (at === -1 || stages[at]?.kind === 'disqualified') return undefined
  return stages.slice(at + 1).find((stage) => stage.kind !== 'disqualified')
}

/**
 * The note the server keeps beside a disqualification. The reason is its own
 * field now, so this is only the note's text.
 */
function disqualifyNote(note: string): string {
  return note.trim()
}

/**
 * Whether the open stage at `index` may swap with its neighbour above (-1) or
 * below (1) in Manage stages. Applied is where every application starts, so it
 * never moves and nothing moves past it, wherever the server put it.
 */
function canReorderStage(
  open: ReadonlyArray<Pick<PipelineStage, 'kind'>>,
  index: number,
  by: -1 | 1,
): boolean {
  const stage = open[index]
  const neighbour = open[index + by]
  return Boolean(stage && neighbour) && stage?.kind !== 'applied' && neighbour?.kind !== 'applied'
}

/** The first word of a candidate's name, for the toasts ("Liam Disqualified"). */
function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? ''
}

export {
  contractAction,
  stageChip,
  ALL_TAB,
  canMove,
  canReopen,
  canReorderStage,
  disqualifyNote,
  disqualifyPlan,
  findStage,
  firstName,
  moveOptionsFor,
  stageAfter,
  stageForTab,
  stageOfKind,
  stageTabs,
}
export type { StageChipKind, CandidateTarget, DisqualifyPlan, MoveOption, StageTab, StageTabItem }
