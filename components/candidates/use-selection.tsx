import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'

import { BulkBar, type SelectGroup } from '@/components/applications/bulk-bar'
import {
  BulkEmailComposer,
  type KeptBulkEmail,
  type ScheduledBulkEmail,
} from '@/components/applications/bulk-email-composer'
import { DisqualifyDialog } from '@/components/applications/disqualify-dialog'
import { byJob, sharedStages, stageIn, stageKey } from '@/lib/candidates/bulk'
import { apiMessage } from '@/lib/jobs/api'
import { useCancelBulkEmail, useFollowAcrossJobs, useMoveAcrossJobs } from '@/lib/mutations'
import { useStagesOfJobs } from '@/lib/queries'
import { nextSelection, type SelectionAnchor } from '@/lib/selection'

import type { RowMenuGroup } from '@/components/applications/candidate-row-menu'
import type { DisqualifyDecision } from '@/components/applications/disqualify-dialog'
import type { JobToastState } from '@/components/jobs/job-toast'
import type { PipelineStage } from '@/lib/applications/pipeline'
import type { Starred } from '@/lib/applications/starred'
import type { CandidateRow } from '@/lib/candidates/api'

interface SelectionOptions {
  /** What's loaded, in the list's order. */
  rows: CandidateRow[]
  /** Everyone in the list, or null if it changed or didn't load. */
  loadEveryone: () => Promise<CandidateRow[] | null>
  stars: Starred
  onToast: (toast: JobToastState) => void
}

interface PeopleSelection {
  checked: ReadonlySet<string>
  check: (id: string, options: { range: boolean }) => void
  checkAll: (all: boolean) => void
  /** They are no longer in that job. */
  letGo: (id: string) => void
  /** Over the table's header while anyone is ticked. */
  bar: ReactElement | undefined
  /** What a ticked row's menu does, while others are ticked too. */
  menuGroup: RowMenuGroup | undefined
  canDecide: boolean
  /** The reasons dialog and the email being written. */
  windows: ReactElement
}

const howMany = (count: number): string => `${count} candidate${count === 1 ? '' : 's'}`
const recipientOf = ({ applicationId, jobId, jobTitle, name, email }: CandidateRow) => ({
  id: applicationId,
  jobId,
  jobTitle,
  name,
  email,
})
type Recipient = ReturnType<typeof recipientOf>

/**
 * Ticking people on the Candidates page, and what the bar does to all of them:
 * the same as on a job's page (applications-view), but they can be in different
 * jobs. Each job's part is its own request, and together they give one toast
 * with one Undo.
 */
function useSelection({ rows, loadEveryone, stars, onToast }: SelectionOptions): PeopleSelection {
  // Who is ticked, as they were last seen: a search can hide them.
  const [ticked, setTicked] = useState<ReadonlyMap<string, CandidateRow>>(new Map())
  const anchor = useRef<SelectionAnchor | null>(null)
  // The group ticked from the bar's ▾, and who was in it, for the bar's count.
  const [group, setGroup] = useState<{ key: SelectGroup; ids: ReadonlySet<string> } | null>(null)
  const [disqualifying, setDisqualifying] = useState<Recipient[] | null>(null)
  const [emailing, setEmailing] = useState<Recipient[] | null>(null)
  /** A deleted or scheduled group email that Undo brought back. */
  const [keptEmail, setKeptEmail] = useState<KeptBulkEmail | undefined>()

  // Undo of a scheduled group email needs to know if another is being written.
  const emailingNow = useRef(emailing)
  useEffect(() => {
    emailingNow.current = emailing
  }, [emailing])

  const loaded = new Map(rows.map((row) => [row.applicationId, row]))
  const people = [...ticked].map(([id, row]) => loaded.get(id) ?? row)
  const checked: ReadonlySet<string> = new Set(ticked.keys())
  const jobIds = [...byJob(people).keys()]
  const stagesOf = useStagesOfJobs(jobIds)
  const jobStages = jobIds.flatMap((jobId) => {
    const stages = stagesOf.get(jobId)
    return stages ? [stages] : []
  })
  const ready = jobStages.length === jobIds.length

  const move = useMoveAcrossJobs()
  const follow = useFollowAcrossJobs()
  const cancelEmails = useCancelBulkEmail('')

  const toast = useCallback(
    (next: Omit<JobToastState, 'id'>): void => onToast({ ...next, id: Date.now() }),
    [onToast],
  )
  const done = (message: string, onUndo?: () => void): void =>
    toast({ kind: 'done', message, onUndo })
  const reportError = (cause: unknown): void =>
    toast({ kind: 'error', message: apiMessage(cause, 'That did not go through. Try again.') })

  function tick(next: Iterable<CandidateRow>): void {
    setTicked(new Map([...next].map((row) => [row.applicationId, row])))
  }
  function clear(): void {
    setTicked(new Map())
    setGroup(null)
    anchor.current = null
  }
  const letGo = (id: string): void =>
    setTicked((current) => new Map([...current].filter(([ticked]) => ticked !== id)))

  function check(id: string, { range }: { range: boolean }): void {
    const order = rows.map((row) => row.applicationId)
    const next = nextSelection(order, checked, anchor.current, id, range)
    anchor.current = next.anchor
    tick([...next.selected].flatMap((id) => loaded.get(id) ?? ticked.get(id) ?? []))
  }
  function checkAll(all: boolean): void {
    if (!all) return clear()
    anchor.current = null
    tick([...people, ...rows])
  }

  /** Ticks a group of the whole list, in place of what was ticked. */
  async function selectGroup(key: SelectGroup): Promise<void> {
    if (key === 'none') return clear()
    const everyone = await loadEveryone()
    if (!everyone) return
    const wanted = everyone.filter(
      (row) =>
        key === 'all' ||
        (key === 'new' && row.isNew) ||
        (key === 'starred' && stars.ids.has(row.applicationId)) ||
        (key === 'followed' && row.followed),
    )
    anchor.current = null
    tick(wanted)
    setGroup({ key, ids: new Set(wanted.map((row) => row.applicationId)) })
    // The bar goes when nobody is ticked, so say why.
    if (wanted.length === 0) toast({ kind: 'info', message: 'No candidates to select' })
  }

  /** Puts people in this stage of their own job. */
  function moveTo(
    stage: PipelineStage,
    decision?: DisqualifyDecision,
    only?: ReadonlySet<string>,
  ): void {
    const moving = only ? people.filter((row) => only.has(row.applicationId)) : people
    const moves = [...byJob(moving)].flatMap(([jobId, group]) => {
      const to = stageIn(stagesOf.get(jobId) ?? [], stage)
      return to ? [{ jobId, stageId: to.id, ids: group.map((row) => row.applicationId) }] : []
    })
    setDisqualifying(null)
    move.mutate(
      {
        moves,
        reason: decision?.reason,
        note: decision?.note || undefined,
        messages: decision?.messages,
        notify: decision?.sendEmail,
      },
      {
        onSuccess: (results) => {
          const moved = new Set(results.filter(({ ok }) => ok).map(({ id }) => id))
          const back = moving.flatMap(({ applicationId: id, jobId, stage: was }) => {
            const from = stageIn(stagesOf.get(jobId) ?? [], was)
            return moved.has(id) && from && stageKey(from) !== stageKey(stage)
              ? [{ id, jobId, from }]
              : []
          })
          const onUndo = back.length > 0 ? () => void moveBack(back) : undefined
          clear()
          const refused = moving.length - moved.size
          if (refused === 0) {
            done(`${howMany(moving.length)} moved to ${stage.name}`, onUndo)
            return
          }
          toast({
            kind: 'error',
            message: `${refused} of ${moving.length} candidates couldn’t be moved`,
            detail: `${moved.size === 0 ? 'None' : `The other ${moved.size}`} moved to ${stage.name}. Flagged and ended applications stay where they are.`,
            onUndo,
          })
        },
        onError: reportError,
      },
    )
  }

  /** Undo of a move: each one back to the stage they were in, a request per job and stage. */
  async function moveBack(
    moved: ReadonlyArray<{ id: string; jobId: string; from: PipelineStage }>,
  ): Promise<void> {
    const groups = new Map<string, { jobId: string; from: PipelineStage; ids: string[] }>()
    for (const { id, jobId, from } of moved) {
      const key = `${jobId} ${from.id}`
      groups.set(key, { jobId, from, ids: [...(groups.get(key)?.ids ?? []), id] })
    }
    // They were told of a decision the first time: Undo doesn't email it again.
    const decided = ({ from }: { from: PipelineStage }): boolean =>
      from.kind === 'hired' || from.kind === 'disqualified'
    let back = 0
    let cause: unknown
    for (const quiet of [false, true]) {
      const moves = [...groups.values()]
        .filter((group) => decided(group) === quiet)
        .map(({ jobId, from, ids }) => ({ jobId, stageId: from.id, ids }))
      if (moves.length === 0) continue
      try {
        const results = await move.mutateAsync({ moves, notify: quiet ? false : undefined })
        back += results.filter(({ ok }) => ok).length
      } catch (error) {
        cause = error
      }
    }
    if (back === moved.length) return done(`${howMany(back)} moved back`)
    toast({
      kind: 'error',
      message: `${moved.length - back} of ${moved.length} candidates couldn’t be moved back`,
      detail: cause
        ? apiMessage(cause, 'Try moving them from the list.')
        : 'Hired and disqualified candidates stay where they are.',
    })
  }

  /** Asks for a reason for everyone ticked who isn't disqualified already. */
  function disqualify(): void {
    const open = people.filter((row) => row.stage?.kind !== 'disqualified')
    if (open.length > 0) setDisqualifying(open.map(recipientOf))
    else toast({ kind: 'info', message: 'They’re already disqualified' })
  }
  function pickStage(stage: PipelineStage): void {
    if (stage.kind === 'disqualified') disqualify()
    else moveTo(stage)
  }

  /** Follows or unfollows each one. The ticked rows say so too, hidden ones included. */
  async function setFollowed(
    who: ReadonlyArray<CandidateRow>,
    next: boolean,
  ): Promise<{ changed: CandidateRow[]; cause?: unknown }> {
    const { failed, cause } = await follow.mutateAsync({
      applications: who.map(({ applicationId: appId, jobId }) => ({ appId, jobId })),
      follow: next,
    })
    const changed = who.filter((row) => !failed.includes(row.applicationId))
    const ids = new Set(changed.map((row) => row.applicationId))
    setTicked(
      (current) =>
        new Map(
          [...current].map(([id, row]) => [id, ids.has(id) ? { ...row, followed: next } : row]),
        ),
    )
    return { changed, cause }
  }
  async function followAll(next: boolean): Promise<void> {
    const count = people.length
    const { changed, cause } = await setFollowed(
      people.filter((row) => row.followed !== next),
      next,
    )
    const onUndo =
      changed.length > 0
        ? () =>
            void setFollowed(changed, !next).then(({ cause }) => {
              if (cause) reportError(cause)
            })
        : undefined
    if (cause)
      toast({
        kind: 'error',
        message: apiMessage(cause, 'That did not go through. Try again.'),
        onUndo,
      })
    else done(`${next ? 'Following' : 'Unfollowed'} ${howMany(count)}`, onUndo)
  }

  function starAll(next: boolean): void {
    const changed = [...checked].filter((id) => stars.ids.has(id) !== next)
    for (const id of changed) stars.setStarred(id, next)
    done(
      next ? `Starred ${howMany(checked.size)}` : `Star removed from ${howMany(checked.size)}`,
      () => changed.forEach((id) => stars.setStarred(id, !next)),
    )
  }

  /** Undo of a scheduled group email: stops them all, and opens it again as it was written. */
  function unschedule(to: ReadonlyArray<Recipient>, scheduled: ScheduledBulkEmail): void {
    cancelEmails.mutate(scheduled.emails, {
      onSuccess: (gone) => {
        const back = to.filter((person) => !gone.includes(person.id))
        // Unless another is being written by now.
        if (back.length > 0 && !emailingNow.current) {
          setKeptEmail(scheduled.kept)
          setEmailing(back)
        }
        if (gone.length > 0)
          toast({
            kind: 'error',
            message: `${gone.length} of ${to.length} emails couldn’t be stopped`,
            detail: 'They may have gone already.',
          })
        else if (emailingNow.current)
          done(`${to.length} scheduled email${to.length === 1 ? '' : 's'} cancelled`)
      },
      onError: reportError,
    })
  }

  // Each job's own team decides on its candidates, so it takes all of them.
  const canDecide = people.every((row) => row.canDecide)
  // As for one candidate: every stage but the one they are all in.
  const options = sharedStages(jobStages)
    .filter((stage) => people.some((row) => !row.stage || stageKey(row.stage) !== stageKey(stage)))
    .map((stage) => ({ stage, enabled: canDecide && !move.isPending }))
  const allFollowed = people.length > 0 && people.every((row) => row.followed)
  const email = (): void => setEmailing(people.map(recipientOf))

  const bar =
    people.length > 0 ? (
      <BulkBar
        count={people.length}
        group={group && [...checked].every((id) => group.ids.has(id)) ? group.key : undefined}
        options={options}
        pending={move.isPending}
        disabled={!canDecide || !ready}
        onPick={pickStage}
        onClear={clear}
        onSelect={(key) => void selectGroup(key)}
        onEmail={email}
        onDisqualify={
          people.every((row) => row.stage?.kind === 'disqualified') ? undefined : disqualify
        }
        allFollowed={allFollowed}
        onFollow={(next) => void followAll(next)}
        allStarred={[...checked].every((id) => stars.ids.has(id))}
        onStar={stars.ready ? starAll : undefined}
      />
    ) : undefined

  const windows = (
    <>
      {disqualifying?.[0] ? (
        <DisqualifyDialog
          jobId={disqualifying[0].jobId}
          name={howMany(disqualifying.length)}
          recipients={disqualifying}
          onRemove={(id) => {
            setDisqualifying(disqualifying.filter((person) => person.id !== id))
            letGo(id)
          }}
          pending={move.isPending}
          onCancel={() => setDisqualifying(null)}
          onToast={toast}
          onConfirm={(decision) => {
            const to = jobStages[0]?.find((stage) => stage.kind === 'disqualified')
            if (to) moveTo(to, decision, new Set(disqualifying.map((person) => person.id)))
          }}
        />
      ) : null}
      {emailing?.[0] ? (
        <BulkEmailComposer
          jobId={emailing[0].jobId}
          recipients={emailing}
          kept={keptEmail}
          onRemove={({ id }) => {
            setEmailing(emailing.filter((person) => person.id !== id))
            letGo(id)
          }}
          onDiscard={(kept) => {
            setEmailing(null)
            setKeptEmail(undefined)
            if (!kept) return
            done('Draft deleted', () => {
              setKeptEmail(kept)
              setEmailing(emailing)
            })
          }}
          onToast={toast}
          onPartlySent={(left) => {
            // Only those still waiting for theirs stay ticked.
            const waiting = new Set(left.map(({ id }) => id))
            setEmailing([...left])
            tick(people.filter((row) => waiting.has(row.applicationId)))
          }}
          onSent={(scheduled) => {
            const count = emailing.length
            const sent = new Set(emailing.map(({ id }) => id))
            setEmailing(null)
            setKeptEmail(undefined)
            // Anyone ticked while it was being written stays ticked.
            setTicked((current) => new Map([...current].filter(([id]) => !sent.has(id))))
            const emails = `${count} email${count === 1 ? '' : 's'}`
            if (scheduled)
              done(`${emails} scheduled for ${scheduled.time}`, () =>
                unschedule(emailing, scheduled),
              )
            else
              done(
                `${emails} ${count === 1 ? 'is' : 'are'} on ${count === 1 ? 'its' : 'their'} way`,
              )
          }}
        />
      ) : null}
    </>
  )

  return {
    checked,
    check,
    checkAll,
    letGo,
    bar,
    menuGroup:
      people.length > 1
        ? {
            count: people.length,
            options,
            allFollowed,
            onPick: pickStage,
            onEmail: email,
            onFollow: (next) => void followAll(next),
          }
        : undefined,
    canDecide: canDecide && ready,
    windows,
  }
}

export { useSelection }
export type { PeopleSelection }
