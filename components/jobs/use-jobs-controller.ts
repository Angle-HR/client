'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { copyWhenReady } from '@/lib/clipboard'
import { takeNote } from '@/lib/contracts/paths'
import { copyTitle, statusChangeMessage } from '@/lib/jobs/actions'
import { BULK_ACTIONS, apiMessage, transitionFor } from '@/lib/jobs/api'
import { changeJobs, shiftJobCounts } from '@/lib/jobs/optimistic'
import { assignedMessage, listNames } from '@/lib/jobs/people'
import { LEVEL_ROLE, splitInvites } from '@/lib/jobs/permissions-step'
import { useJobs } from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests, type JobMemberRole } from '@/lib/requests'

import type { ExportFormat, ExportScope } from '@/components/jobs/job-modals'
import type { JobToastState } from '@/components/jobs/job-toast'
import type { AccessLevel } from '@/lib/jobs/permissions-step'
import type { Job, JobManager, JobStatus } from '@/lib/jobs/types'

/**
 * Everything the jobs page can do to jobs, with its feedback.
 *
 * Each action calls the hiring API, then reloads the lists so the page shows
 * what the server now holds. A status change shows at once and the jobs the
 * server refuses go back. Undo is a second call that reverses the first.
 * Where the API has a bulk action it is used; everything else goes one job at
 * a time, and the jobs that could not be changed are reported with the reason.
 */

type JobDialog =
  | {
      type: 'status'
      jobIds: string[]
      status: Exclude<JobStatus, 'open' | 'draft'>
      /** Runs when the change is confirmed, not when it is cancelled. */
      onConfirmed?: () => void
    }
  | { type: 'delete'; jobIds: string[] }
  | { type: 'closing-date'; jobIds: string[] }
  | { type: 'export'; jobIds: string[]; single?: boolean }
  | { type: 'assign'; jobIds: string[] }

/** One person on a job's team, as the API saves it. */
interface TeamRow {
  userId: string
  role: JobMemberRole
}

function download(filename: string, contents: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/** Runs one call per item and sorts the items into those that worked and those that did not. */
async function each<T>(
  items: T[],
  call: (item: T) => Promise<unknown>,
): Promise<{ done: T[]; failed: { item: T; error: unknown }[] }> {
  const results = await Promise.allSettled(items.map(call))
  const done: T[] = []
  const failed: { item: T; error: unknown }[] = []
  results.forEach((result, index) => {
    const item = items[index] as T
    if (result.status === 'fulfilled') done.push(item)
    else failed.push({ item, error: result.reason })
  })
  return { done, failed }
}

/** The statuses in which the API gives a job a public link. */
const HAS_LINK: ReadonlySet<JobStatus> = new Set(['open', 'paused'])

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many)

function useJobsController() {
  const jobsQuery = useJobs()
  const queryClient = useQueryClient()
  const jobs = useMemo(() => jobsQuery.data ?? [], [jobsQuery.data])

  const [dialog, setDialog] = useState<JobDialog | null>(null)
  const [toast, setToast] = useState<JobToastState | null>(null)
  const toastId = useRef(0)

  const notify = useCallback((next: Omit<JobToastState, 'id'>) => {
    toastId.current += 1
    setToast({ ...next, id: toastId.current })
  }, [])

  // Back from a contract by its trail's "Jobs": what was done there, and its Undo.
  useEffect(() => {
    const left = takeNote()
    if (!left) return
    const { undo } = left
    const undoIt = async (): Promise<void> => {
      try {
        await undo?.()
        await queryClient.invalidateQueries({ queryKey: queryKeys.applications(left.jobId) })
      } catch (cause) {
        notify({ kind: 'error', message: apiMessage(cause, 'That couldn’t be undone.') })
      }
    }
    // After this first draw, so the toast slides in.
    queueMicrotask(() =>
      notify({
        kind: 'done',
        message: left.message,
        onUndo: undo ? () => void undoIt() : undefined,
      }),
    )
  }, [notify, queryClient])

  const reload = useCallback(
    () => queryClient.invalidateQueries({ queryKey: queryKeys.jobs }),
    [queryClient],
  )

  /**
   * Shows jobs changed in every cached list at once, and moves them between
   * the status counts. The lists reload after, with what the server holds.
   */
  const showJobs = useCallback(
    (
      changes: ReadonlyMap<string, Partial<Job>>,
      moves: ReadonlyArray<readonly [JobStatus, JobStatus]>,
    ) => {
      queryClient.setQueriesData<Job[]>(
        { queryKey: queryKeys.jobs, predicate: ({ queryKey }) => queryKey[2] !== 'counts' },
        (list) => list && changeJobs(list, changes),
      )
      if (moves.length === 0) return
      queryClient.setQueryData<Record<JobStatus, number>>(
        queryKeys.jobCounts,
        (counts) => counts && shiftJobCounts(counts, moves),
      )
    },
    [queryClient],
  )

  /** Says what could not be done, in the API's own words. */
  const reportFailures = useCallback(
    (failed: { error?: unknown; reason?: string }[]) => {
      const first = failed[0]
      if (!first) return
      notify({
        kind: 'error',
        message: plural(
          failed.length,
          '1 job could not be changed',
          `${failed.length} jobs could not be changed`,
        ),
        detail: first.reason ?? apiMessage(first.error),
      })
    },
    [notify],
  )

  /**
   * Moves jobs to a status and reports back which moved, with the status each
   * had before so the change can be undone.
   */
  const moveJobs = useCallback(async (targets: Job[], status: JobStatus) => {
    const moved: { job: Job; before: JobStatus }[] = []
    const failed: { error?: unknown; reason?: string }[] = []

    // Jobs in different statuses need different actions to reach the same
    // one: a paused job is resumed and a closed one reopened.
    const byAction = new Map<string, Job[]>()
    for (const job of targets) {
      const action = transitionFor(job.status, status)
      if (!action) {
        failed.push(
          job.status === 'draft'
            ? {
                reason:
                  status === 'open'
                    ? 'Drafts are published one at a time, from their Publish step.'
                    : 'A draft hasn’t been published yet.',
              }
            : { error: new Error('No such change') },
        )
      } else byAction.set(action, [...(byAction.get(action) ?? []), job])
    }

    await Promise.all(
      [...byAction].map(async ([action, group]) => {
        const bulkAction = BULK_ACTIONS[action]
        if (bulkAction && group.length > 1) {
          try {
            const result = await requests.bulkJobs(
              bulkAction,
              group.map((job) => job.id),
            )
            const done = new Set((result.done ?? []).map((item) => item.id))
            const reasons = new Map((result.skipped ?? []).map((item) => [item.id, item.reason]))
            // A job the answer leaves out wasn't moved either, and is reported
            // rather than quietly put back.
            for (const job of group) {
              if (done.has(job.id)) moved.push({ job, before: job.status })
              else failed.push({ reason: reasons.get(job.id) })
            }
          } catch (error) {
            failed.push({ error })
          }
          return
        }
        const result = await each(group, (job) =>
          requests.transitionJob(job.id, action, job.revision),
        )
        for (const job of result.done) moved.push({ job, before: job.status })
        failed.push(...result.failed)
      }),
    )
    return { moved, failed }
  }, [])

  const applyStatus = useCallback(
    async (jobIds: string[], status: JobStatus) => {
      const ids = new Set(jobIds)
      const targets = jobs.filter((job) => ids.has(job.id))
      const movable = targets.filter((job) => transitionFor(job.status, status))
      // The cards move straight away. A reload already on its way would put them back.
      await queryClient.cancelQueries({ queryKey: queryKeys.jobs })
      showJobs(
        new Map(movable.map((job) => [job.id, { status }])),
        movable.map((job) => [job.status, status] as const),
      )
      const { moved, failed } = await moveJobs(targets, status)
      // Those the server refused go back. Those it moved have a new revision,
      // so the next change to them asks the server for it.
      const movedIds = new Set(moved.map(({ job }) => job.id))
      const refused = movable.filter((job) => !movedIds.has(job.id))
      showJobs(
        new Map<string, Partial<Job>>([
          ...refused.map((job): [string, Partial<Job>] => [job.id, { status: job.status }]),
          ...moved.map(({ job }): [string, Partial<Job>] => [job.id, { revision: undefined }]),
        ]),
        refused.map((job) => [status, job.status] as const),
      )
      void reload()

      if (moved.length > 0) {
        notify({
          kind: 'undoable',
          message: statusChangeMessage(status, moved.length),
          onUndo: () => {
            // Each job goes back to the status it had, at once; any the server
            // won't move back return. The revision has moved on, so it is left
            // for the server to check.
            showJobs(
              new Map(moved.map(({ job, before }) => [job.id, { status: before }])),
              moved.map(({ before }) => [status, before] as const),
            )
            void each(moved, ({ job, before }) => {
              const action = transitionFor(status, before)
              return action ? requests.transitionJob(job.id, action) : Promise.resolve()
            }).then(({ failed: notUndone }) => {
              const kept = notUndone.map(({ item }) => item)
              showJobs(
                new Map(kept.map(({ job }) => [job.id, { status }])),
                kept.map(({ before }) => [before, status] as const),
              )
              reportFailures(notUndone)
              return reload()
            })
          },
        })
      }
      if (failed.length > 0 && moved.length === 0) reportFailures(failed)
      else if (failed.length > 0) window.setTimeout(() => reportFailures(failed), 0)
    },
    [jobs, moveJobs, notify, queryClient, reload, reportFailures, showJobs],
  )

  // Changes to a job's team wait for the one before on the same job, so each
  // starts from the team the last one saved.
  const changing = useRef(new Map<string, Promise<unknown>>())

  /**
   * Saves a change to a job's team, in turn. `change` gets the team as the
   * server has it, without the creator (the API refuses them), and gives back
   * the whole team to save. `onFailed` puts back what was shown early.
   */
  const changeTeam = useCallback(
    (
      job: Job,
      change: (team: TeamRow[]) => TeamRow[],
      onFailed?: (error: unknown) => void,
    ): Promise<void> => {
      const before = changing.current.get(job.id)
      const run = (before ?? Promise.resolve()).then(async () => {
        const members = await requests.getJobMembers(job.id)
        const team = members
          .filter((row) => row.user_id && row.user_id !== job.createdBy.id)
          .map((row) => ({
            userId: row.user_id as string,
            role: (row.role as JobMemberRole | undefined) ?? 'hiring_manager',
          }))
        // After a change before this one, the revision on the list is out of
        // date, so the server is asked for it.
        await requests.setJobMembers(job.id, change(team), before ? undefined : job.revision)
      })
      const settled = run.then(
        // The job has a new revision now, so the next change asks the server for it.
        () => showJobs(new Map([[job.id, { revision: undefined }]]), []),
        (error: unknown) => onFailed?.(error),
      )
      changing.current.set(job.id, settled)
      void settled.then(() => {
        // The lists reload once the last change to this job is saved, so an
        // earlier reload doesn't undo someone still being changed.
        if (changing.current.get(job.id) !== settled) return
        changing.current.delete(job.id)
        // The job's own page shows the same people as its Team.
        void queryClient.invalidateQueries({ queryKey: queryKeys.jobMembers(job.id) })
        void queryClient.invalidateQueries({ queryKey: queryKeys.job(job.id) })
        return reload()
      })
      return run
    },
    [queryClient, reload, showJobs],
  )

  /**
   * Someone ticked or unticked in a job's Managed by list. They show on (or
   * leave) the job at once; ticked, they join its team as a hiring manager,
   * and unticked they leave it. The rest of the team, and their roles, stay as
   * the server has them. The creator always has access and is never changed.
   */
  const setManaging = useCallback(
    (jobId: string, person: JobManager, managing: boolean) => {
      const job = jobs.find((item) => item.id === jobId)
      const personId = person.id
      if (!job || !personId || personId === job.createdBy.id) return
      const at = job.managers.findIndex((manager) => manager.id === personId)
      if (managing === at >= 0) return

      showJobs(
        new Map([
          [
            jobId,
            {
              managers: managing
                ? [...job.managers, person]
                : job.managers.filter((manager) => manager.id !== personId),
            },
          ],
        ]),
        [],
      )
      void changeTeam(
        job,
        (team) => {
          const others = team.filter((row) => row.userId !== personId)
          return managing ? [...others, { userId: personId, role: 'hiring_manager' }] : others
        },
        (error: unknown) => {
          // Only this person goes back: other changes since stay.
          queryClient.setQueriesData<Job[]>(
            { queryKey: queryKeys.jobs, predicate: ({ queryKey }) => queryKey[2] !== 'counts' },
            (list) =>
              list?.map((item) => {
                if (item.id !== jobId) return item
                const rest = item.managers.filter((m) => m.id !== personId)
                if (managing) return { ...item, managers: rest }
                // Back in the place they had.
                const managers = [...rest]
                managers.splice(Math.min(at, rest.length), 0, person)
                return { ...item, managers }
              }),
          )
          reportFailures([{ error }])
        },
      )
    },
    [changeTeam, jobs, queryClient, reportFailures, showJobs],
  )
  const addManager = useCallback(
    (jobId: string, person: JobManager) => setManaging(jobId, person, true),
    [setManaging],
  )
  const removeManager = useCallback(
    (jobId: string, person: JobManager) => setManaging(jobId, person, false),
    [setManaging],
  )

  // The jobs "Invite new team members" was opened from. Apart from `dialog`,
  // because it can open over Assign Job to… and go back to it.
  const [inviteJobIds, setInviteJobIds] = useState<string[] | null>(null)
  const [sendingInvite, setSendingInvite] = useState(false)

  /**
   * Sends the invites typed in "Invite a new team member" (10910:443955). An
   * address of someone already in the workspace joins the job's team at the
   * chosen level; any other gets a company invite. The API can't tie an invite
   * to a job or a level yet, so a newcomer has to be added to the job, with
   * their level, after they join.
   */
  const sendInvite = async (typed: string[], level: AccessLevel, directory: JobManager[]) => {
    if (!inviteJobIds || sendingInvite) return
    const targets = jobs.filter((job) => inviteJobIds.includes(job.id))
    const { people, emails } = splitInvites(typed, directory, undefined)
    const joining = targets
      .map((job) => ({ job, people: people.filter((person) => person.id !== job.createdBy.id) }))
      .filter((item) => item.people.length > 0)
    if (joining.length === 0 && emails.length === 0) {
      // Only the job's creator was typed.
      setInviteJobIds(null)
      notify({
        kind: 'info',
        message: `${listNames(people.map((person) => person.name))} already has access`,
      })
      return
    }

    setSendingInvite(true)
    const [joined, sent] = await Promise.all([
      each(joining, (item) => {
        const ids = new Set(item.people.map((person) => person.id))
        return changeTeam(item.job, (team) => [
          ...team.filter((row) => !ids.has(row.userId)),
          ...item.people.map((person) => ({
            userId: person.id as string,
            role: LEVEL_ROLE[level],
          })),
        ])
      }),
      each(emails, (email) => requests.inviteTeammate({ email })),
    ])
    setSendingInvite(false)

    const failed = [
      ...joined.failed.map(({ item, error }) => ({
        who: item.people.map((person) => person.name),
        error,
      })),
      ...sent.failed.map(({ item, error }) => ({ who: [item], error })),
    ]
    const first = failed[0]
    if (!first) {
      setInviteJobIds(null)
      notify({ kind: 'done', message: 'Invite sent' })
      return
    }
    // Nothing went: the modal stays, with what was typed, to try again. When
    // only some did it closes, so those aren't sent twice, and says who is left.
    const someSent = joined.done.length + sent.done.length > 0
    if (someSent) setInviteJobIds(null)
    notify({
      kind: 'error',
      message: someSent
        ? `Not sent to ${listNames([...new Set(failed.flatMap(({ who }) => who))])}`
        : 'Invite not sent',
      detail: apiMessage(first.error),
    })
  }

  /**
   * Only taking an open job off its job boards asks first (Figma: "Changing
   * Job status for Open jobs", 7964:213181). Every other change, reopening
   * included, happens at once with Undo in the toast ("Changing Job status for
   * other jobs", 7964:213102). Either way it is the same whether a status was
   * picked from a menu or the job was dropped on another group.
   * `onConfirmed` runs only after the confirm step, not for a change that
   * didn't ask.
   */
  const requestStatus = useCallback(
    (jobIds: string[], status: JobStatus, onConfirmed?: () => void) => {
      if (status === 'draft') return // Nothing moves to draft: see STATUS_TARGETS.
      const changing = jobs.filter((job) => jobIds.includes(job.id) && job.status !== status)
      if (changing.length === 0) return
      const ids = changing.map((job) => job.id)
      if (status === 'open' || !changing.some((job) => job.status === 'open')) {
        void applyStatus(ids, status)
      } else setDialog({ type: 'status', jobIds: ids, status, onConfirmed })
    },
    [applyStatus, jobs],
  )

  const duplicate = useCallback(
    async (jobIds: string[]) => {
      const copies: string[] = []
      // Each copy is named apart from its original: "- copy", then "- copy(1)"…
      // The API copies the title as it is, so the copy is renamed after.
      // One at a time, so two copies of one job don't take the same name.
      const taken = new Set(jobs.map((job) => job.title))
      const failed: { item: string; error: unknown }[] = []
      for (const id of jobIds) {
        try {
          const copy = await requests.duplicateJob(id)
          copies.push(copy)
          const original = jobs.find((job) => job.id === id)
          if (original && copy) {
            const title = copyTitle(original.title, taken)
            taken.add(title)
            await requests.updateJob(copy, { title })
          }
        } catch (error) {
          failed.push({ item: id, error })
        }
      }
      await reload()

      if (copies.length > 0) {
        notify({
          kind: 'undoable',
          message: `${copies.length} ${plural(copies.length, 'Job has', 'Jobs have')} been duplicated`,
          // A copy is a draft, and drafts can be deleted.
          onUndo: () => {
            void each(copies, (id) => requests.deleteJob(id)).then(({ failed: notUndone }) => {
              reportFailures(notUndone)
              return reload()
            })
          },
        })
      }
      if (failed.length > 0) reportFailures(failed)
    },
    [jobs, notify, reload, reportFailures],
  )

  /**
   * Copies the jobs' public links, one per line, as the API gives them. Only an
   * open or paused job has one. Not in Figma: what is said when some have none.
   */
  const copyLinks = useCallback(
    async (jobIds: string[]) => {
      const ids = new Set(jobIds)
      const live = jobs.filter((job) => ids.has(job.id) && HAS_LINK.has(job.status))
      if (live.length === 0) {
        notify({
          kind: 'info',
          message: plural(jobIds.length, 'This job has no link', 'These jobs have no links'),
          detail: 'Only open and paused jobs have a link to share.',
        })
        return
      }
      const urls = new Map<string, string>()
      const found = each(live, async (job) => {
        const url = (await requests.getShareKit(job.id)).job_url
        if (!url) throw new Error('No link')
        urls.set(job.id, url)
      })
      try {
        await copyWhenReady(
          found.then(({ done, failed }) => {
            if (done.length === 0) throw failed[0]?.error
            return done.map((job) => urls.get(job.id)).join('\n')
          }),
        )
      } catch {
        const { done, failed } = await found
        notify({
          kind: 'error',
          message: plural(live.length, 'Could not copy the link', 'Could not copy the links'),
          detail: done.length === 0 ? apiMessage(failed[0]?.error) : undefined,
        })
        return
      }
      const { done, failed } = await found
      const without = jobIds.length - live.length
      const parts = [
        plural(
          done.length,
          'Link copied to your clipboard',
          `${done.length} links copied to your clipboard`,
        ),
      ]
      if (without > 0)
        parts.push(plural(without, '1 job has no link', `${without} jobs have no link`))
      if (failed.length > 0) parts.push(`${failed.length} failed, try again`)
      notify({
        kind: 'undoable',
        message: parts.join('. '),
        // The design offers Undo here; undoing a copy means emptying the clipboard.
        onUndo: () => void navigator.clipboard.writeText(''),
      })
    },
    [jobs, notify],
  )

  const selected = (jobIds: string[]) => {
    const ids = new Set(jobIds)
    return jobs.filter((job) => ids.has(job.id))
  }

  const confirmDialog = {
    status: () => {
      if (dialog?.type !== 'status') return
      void applyStatus(dialog.jobIds, dialog.status)
      dialog.onConfirmed?.()
      setDialog(null)
    },
    delete: () => {
      if (dialog?.type !== 'delete') return
      const targets = selected(dialog.jobIds)
      setDialog(null)
      // The API deletes drafts only and refuses anything else, which is
      // reported back rather than hidden.
      void each(targets, (job) => requests.deleteJob(job.id, job.revision)).then(
        async ({ done, failed }) => {
          await reload()
          if (done.length > 0) {
            notify({
              kind: 'done',
              message: plural(done.length, 'Job permanently deleted', 'Jobs permanently deleted'),
            })
          }
          if (failed.length > 0) reportFailures(failed)
        },
      )
      return dialog.jobIds
    },
    closingDate: (isoDate: string) => {
      if (dialog?.type !== 'closing-date') return
      const targets = selected(dialog.jobIds)
      setDialog(null)
      void each(targets, (job) => requests.setJobClosingDate(job.id, isoDate, job.revision)).then(
        async ({ done, failed }) => {
          await reload()
          if (done.length > 0) {
            notify({
              kind: 'undoable',
              message: 'Job closing date updated',
              // Back to the date each job had; an empty one clears it.
              onUndo: () => {
                void each(done, (job) =>
                  requests.setJobClosingDate(job.id, job.closingDate ?? ''),
                ).then(({ failed: notUndone }) => {
                  reportFailures(notUndone)
                  return reload()
                })
              },
            })
          }
          if (failed.length > 0) reportFailures(failed)
        },
      )
    },
    assign: (people: JobManager[], level: AccessLevel = 'manage') => {
      if (dialog?.type !== 'assign' || people.length === 0) return
      const targets = selected(dialog.jobIds)
      setDialog(null)
      const role = LEVEL_ROLE[level]
      // The people picked take the level picked; the job's other hiring
      // managers stop managing it. Reviewers and viewers stay as they were.
      // The creator already has access and is never sent (the API refuses them).
      const picked = new Set(
        people.map((person) => person.id).filter((id): id is string => Boolean(id)),
      )
      void each(targets, (job) =>
        changeTeam(job, (team) => [
          ...team.filter((row) => row.role !== 'hiring_manager' && !picked.has(row.userId)),
          ...[...picked]
            .filter((id) => id !== job.createdBy.id)
            .map((userId) => ({ userId, role })),
        ]),
      ).then(({ done, failed }) => {
        if (done.length > 0) {
          notify({ kind: 'done', message: 'Job assigned', detail: assignedMessage(done, people) })
        }
        if (failed.length > 0) reportFailures(failed)
      })
    },
    export: (scope: ExportScope, format: ExportFormat) => {
      if (dialog?.type !== 'export') return
      const ids = scope === 'all' ? undefined : dialog.jobIds
      setDialog(null)
      notify({ kind: 'progress', message: 'Exporting selection' })
      void requests.exportJobs({ ids, format }).then(
        (file) => {
          download(
            `jobs.${format}`,
            file,
            format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json',
          )
          notify({ kind: 'done', message: 'Selection exported' })
        },
        (error: unknown) =>
          notify({ kind: 'error', message: 'Export failed', detail: apiMessage(error) }),
      )
    },
  }

  return {
    jobsQuery,
    jobs,
    addManager,
    removeManager,
    inviting: inviteJobIds !== null,
    sendingInvite,
    openInvite: setInviteJobIds,
    closeInvite: () => setInviteJobIds(null),
    sendInvite,
    dialog,
    toast,
    notify,
    openDialog: setDialog,
    closeDialog: () => setDialog(null),
    dismissToast: useCallback(() => setToast(null), []),
    requestStatus,
    applyStatus,
    duplicate,
    copyLinks,
    confirmDialog,
  }
}

export { useJobsController }
export type { JobDialog }
