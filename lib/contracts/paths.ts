import { toShortId } from '@/lib/short-id'

/** The candidate's contract, to write, send and follow. */
function contractPath(jobId: string, appId: string): string {
  return `/dashboard/jobs/${toShortId(jobId)}/applications/${toShortId(appId)}/contract`
}

/** The contract as the candidate would see it, in a tab of its own. */
function contractPreviewPath(jobId: string, appId: string): string {
  return `/contract-preview/${toShortId(jobId)}/${toShortId(appId)}`
}

/** How a contract is opened: `send` goes on to sending it, `view` opens one that is over too. */
interface ContractOptions {
  send?: boolean
  view?: boolean
}

/** Left for the job's candidates page as the contract closes. */
interface LeavingNote {
  jobId: string
  /** Their stage, whose tab it opens on. */
  stageId: string
  message: string
  /** Puts it back; the page reloads its list after. */
  undo?: () => Promise<unknown>
}

let note: LeavingNote | null = null

function leaveNote(next: LeavingNote): void {
  note = next
}

/** Reads it, once. */
function takeNote(jobId: string): LeavingNote | null {
  if (note?.jobId !== jobId) return null
  const left = note
  note = null
  return left
}

export { contractPath, contractPreviewPath, leaveNote, takeNote }
export type { ContractOptions, LeavingNote }
