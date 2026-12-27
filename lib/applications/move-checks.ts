import { isLiveOffer, type Interview, type Offer } from './communications'

import type { ApplicationStatus } from './api'
import type { PipelineStage, StageKind } from './pipeline'

/**
 * What a move asks about first (Figma 11747:1028505, "Moving User forward and
 * backward between Stages"). Going forward to Interview offers an invite;
 * going back asks about what was already sent: an offer, a booked interview, or
 * the disqualification.
 */

function placeOf(stages: ReadonlyArray<PipelineStage>, id: string): number {
  return stages.findIndex((stage) => stage.id === id)
}

/** Whether `to` comes before the stage with id `from`. False when either is unknown. */
function movesBack(
  stages: ReadonlyArray<PipelineStage>,
  from: string,
  to: Pick<PipelineStage, 'id'>,
): boolean {
  const start = placeOf(stages, from)
  const end = placeOf(stages, to.id)
  return start >= 0 && end >= 0 && end < start
}

/** Whether `to` comes before the job's stage of this kind, or the job has none. */
function isBefore(
  stages: ReadonlyArray<PipelineStage>,
  to: Pick<PipelineStage, 'id'>,
  kind: StageKind,
): boolean {
  const mark = stages.findIndex((stage) => stage.kind === kind)
  return mark < 0 || placeOf(stages, to.id) < mark
}

interface MoveBackQuestions {
  /** An offer the move leaves behind. A sent one has to be withdrawn first; a draft is only mentioned. */
  offer?: Offer
  /** Interviews still to come, soonest first: cancel them, or keep them. */
  interviews: Interview[]
}

/** What a move back to `to` leaves behind that the person should decide about. */
function moveBackQuestions({
  stages,
  to,
  status,
  offers,
  interviews,
  now,
}: {
  stages: ReadonlyArray<PipelineStage>
  to: Pick<PipelineStage, 'id'>
  status: ApplicationStatus
  offers: ReadonlyArray<Offer>
  interviews: ReadonlyArray<Interview>
  now: number
}): MoveBackQuestions {
  return {
    // Someone hired has signed theirs, and Figma asks the same of them (11747:1029029).
    offer: isBefore(stages, to, 'offer')
      ? offers.find(
          (offer) => isLiveOffer(offer) || (status === 'hired' && offer.status === 'signed'),
        )
      : undefined,
    interviews: isBefore(stages, to, 'interview')
      ? interviews
          .filter((item) => item.status === 'scheduled' && Date.parse(item.startsAt) > now)
          .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
      : [],
  }
}

/** Why an offer is withdrawn: Figma's list (11747:1030070), in its order. */
const WITHDRAW_REASONS: ReadonlyArray<string> = [
  'Role no longer available',
  'Budget or headcount changed',
  'Background or reference check',
  'Not eligible to work in this location',
  'Offer sent with errors',
  'Other',
]

/**
 * The reason and note as a note for the team. Not in the API yet: withdrawing
 * an offer takes neither, so they would be lost.
 */
function withdrawalNote(reason: string, note: string): string {
  return [`Offer withdrawn: ${reason}`, note.trim()].filter(Boolean).join('\n\n')
}

/**
 * "Don't ask again for this job" (11747:1030208): from then on a move to
 * Interview only moves them, and nothing opens (the user's call, 27 Dec). Kept
 * in this browser for the person signed in, as stars are.
 */
const PREFIX = 'openhr.interview-invite.'

function skipsInvite(userId: string | undefined, jobId: string): boolean {
  if (!userId) return false
  try {
    return window.localStorage.getItem(`${PREFIX}${userId}.${jobId}`) !== null
  } catch {
    return false
  }
}

function skipInvite(userId: string | undefined, jobId: string): void {
  if (!userId) return
  try {
    window.localStorage.setItem(`${PREFIX}${userId}.${jobId}`, 'skip')
  } catch {
    // Storage is off or full: it asks again next time.
  }
}

export {
  WITHDRAW_REASONS,
  isBefore,
  moveBackQuestions,
  movesBack,
  skipInvite,
  skipsInvite,
  withdrawalNote,
}
export type { MoveBackQuestions }
