'use client'

import { useMutation, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { useRef } from 'react'

import { toStatus } from './applications/api'
import { changeInList, shiftStageCount } from './applications/optimistic'
import { disqualifyPlan } from './applications/stages'
import { queryKeys } from './query-keys'
import { requests } from './requests'

import type {
  Applicant,
  ApplicantDetail,
  ApplicationStatus,
  CandidateFields,
} from './applications/api'
import type { ApplicationDecision } from './applications/api-types'
import type {
  EmailTemplateBody,
  InterviewBody,
  MessageBody,
  OfferBody,
} from './applications/communications'
import type { ContactInfo } from './applications/contact-info'
import type { Availability, BookingLinkBody } from './applications/events'
import type { MailboxProvider } from './applications/mailbox'
import type { PublicOffer } from './applications/offers'
import type { ApplicantPages, ListFilters } from './applications/optimistic'
import type { NoteBody, Tag } from './applications/pipeline'
import type { SignatureBody } from './applications/signatures'
import type { ApplicationAnswers } from './careers/application'
import type { ApplicationAttempt } from './careers/attempt'
import type { CareersJob } from './careers/types'
import type { ApiRulesBody } from './compliance/api-types'
import type { Contract, FieldValues } from './contracts/contract'
import type { ApiJobView } from './jobs/api-types'
import type { ApiCompanySetup, ApiKybState } from './organization/api-types'
import type { OnboardingProgressSummary, ProductOnboardingStatusData } from './types'

/**
 * Sends a candidate's application for one job. `source` is the `src` of the link they came from.
 * One form is one attempt, however many times Submit is pressed.
 */
function useSubmitApplication(job: CareersJob, source?: string) {
  const attempt = useRef<ApplicationAttempt>({})
  return useMutation({
    mutationFn: ({
      answers,
      declaration,
    }: {
      answers: ApplicationAnswers
      declaration: { country?: string; privacyAcknowledged: boolean; consent: boolean }
    }) => requests.submitApplication(job, answers, declaration, source, attempt.current),
  })
}

/** Decides a flagged application (`proceed` or `reject`), then reloads the job's applications. */
function useReviewApplication(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      appId,
      ...body
    }: {
      appId: string
      decision: ApplicationDecision
      note?: string
    }) => requests.reviewApplication(jobId, appId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.applications(jobId) }),
  })
}

/** Signs an offer, then shows the signed state from the answer. */
function useSignOffer(token: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { full_name: string; consent: boolean; values?: FieldValues }) =>
      requests.signPublicOffer(token, body),
    onSuccess: (offer) => queryClient.setQueryData(queryKeys.publicOffer(token), offer),
  })
}

/** Declines an offer, then reloads it to show it ended. */
function useDeclineOffer(token: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ reason, message }: { reason?: string; message?: string }) =>
      requests.declinePublicOffer(token, reason, message),
    // A declined offer's link stops answering, so a refetch would say "not available" right after
    // the candidate answered. Keep what they read and mark it declined.
    onSuccess: () =>
      queryClient.setQueryData<PublicOffer>(queryKeys.publicOffer(token), (offer) =>
        offer ? { ...offer, status: 'declined', canRespond: false } : offer,
      ),
  })
}

/** Everything under one application that a send, schedule or offer changes. */
function useApplicationRefresh(jobId: string): () => Promise<unknown> {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.applications(jobId) })
}

/** Writes to the candidate. Reloads the emails, the files waiting, and the timeline. */
function useSendApplicationEmail(jobId: string, appId: string) {
  const refresh = useApplicationRefresh(jobId)
  return useMutation({
    mutationFn: (body: MessageBody) => requests.sendApplicationEmail(jobId, appId, body),
    onSuccess: refresh,
  })
}

/** How many of a group's requests are in the air at once, where the API has none for a group. */
const AT_ONCE = 5

/** Runs `task` for every item, a few at a time, and answers in the same order. */
async function inBatches<Item, Result>(
  items: ReadonlyArray<Item>,
  task: (item: Item) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = []
  for (let start = 0; start < items.length; start += AT_ONCE)
    results.push(...(await Promise.all(items.slice(start, start + AT_ONCE).map(task))))
  return results
}

/** Reads the applicants of these jobs again. */
function refreshJobs(queryClient: QueryClient, jobIds: Iterable<string>): Promise<unknown> {
  return Promise.all(
    [...new Set(jobIds)].map((jobId) =>
      queryClient.invalidateQueries({ queryKey: queryKeys.applications(jobId) }),
    ),
  )
}

/**
 * One email per candidate (the API has no group email). A file is uploaded to
 * each candidate's application first, and taken off again if their email then
 * fails. Answers with the applications whose email failed; one failing
 * doesn't stop the rest.
 */
function useSendBulkEmail(ofJob: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      emails,
      files,
    }: {
      /** `jobId` where they are in different jobs. */
      emails: ReadonlyArray<{ appId: string; jobId?: string; body: MessageBody }>
      files: ReadonlyArray<File>
    }) => {
      const results = await inBatches(emails, async ({ appId, jobId = ofJob, body }) => {
        const uploaded: string[] = []
        try {
          for (const file of files)
            uploaded.push((await requests.uploadApplicationAttachment(jobId, appId, file)).id)
          const sent = await requests.sendApplicationEmail(
            jobId,
            appId,
            uploaded.length ? { ...body, attachment_ids: uploaded } : body,
          )
          return { appId, jobId, messageId: sent.id }
        } catch {
          await Promise.allSettled(
            uploaded.map((id) => requests.deleteApplicationAttachment(jobId, appId, id)),
          )
          return { appId, jobId, messageId: null }
        }
      })
      return {
        failed: results.flatMap(({ appId, messageId }) => (messageId === null ? [appId] : [])),
        sent: results.flatMap(({ appId, jobId, messageId }) =>
          messageId === null ? [] : [{ appId, jobId, messageId }],
        ),
      }
    },
    onSuccess: (_, { emails }) =>
      void refreshJobs(
        queryClient,
        emails.map(({ jobId = ofJob }) => jobId),
      ),
  })
}

/** Undo of a scheduled group email: stops each one. Answers with those that had already gone. */
function useCancelBulkEmail(ofJob: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      sent: ReadonlyArray<{ appId: string; jobId?: string; messageId: string }>,
    ) => {
      const gone = await inBatches(sent, ({ appId, jobId = ofJob, messageId }) =>
        requests.cancelApplicationEmail(jobId, appId, messageId).then(
          () => null,
          () => appId,
        ),
      )
      return gone.filter((appId) => appId !== null)
    },
    onSettled: (_, __, sent) =>
      void refreshJobs(
        queryClient,
        sent.map(({ jobId = ofJob }) => jobId),
      ),
  })
}

function usePreviewApplicationEmail(jobId: string, appId: string) {
  return useMutation({
    mutationFn: (body: MessageBody) => requests.previewApplicationEmail(jobId, appId, body),
  })
}

function useCancelApplicationEmail(jobId: string, appId: string) {
  const refresh = useApplicationRefresh(jobId)
  return useMutation({
    mutationFn: (messageId: string) => requests.cancelApplicationEmail(jobId, appId, messageId),
    onSuccess: refresh,
  })
}

/** Forwards an email to teammates. Reloads the timeline, which says who got it. */
function useForwardApplicationEmail(jobId: string, appId: string) {
  const refresh = useApplicationRefresh(jobId)
  return useMutation({
    mutationFn: ({
      messageId,
      ...body
    }: {
      messageId: string
      user_ids: string[]
      note?: string
    }) => requests.forwardApplicationEmail(jobId, appId, messageId, body),
    onSuccess: refresh,
  })
}

/** What went wrong with changing a scheduled email, in words the composer shows. */
const EMAIL_GONE = 'It may have gone already, so it wasn’t changed.'

/**
 * Changes a scheduled email. The API can't edit one, so a new one takes its
 * place: written first, so a refusal leaves the old one as it was. When the
 * old one can't be stopped (it has gone), the new one is stopped instead, or
 * the candidate would get both.
 */
function useEditScheduledEmail(jobId: string, appId: string) {
  const refresh = useApplicationRefresh(jobId)
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: MessageBody }) => {
      const saved = await requests.sendApplicationEmail(jobId, appId, body)
      try {
        await requests.cancelApplicationEmail(jobId, appId, id)
      } catch {
        await requests.cancelApplicationEmail(jobId, appId, saved.id).catch(() => {
          throw new Error(
            'The old email couldn’t be stopped, so both are scheduled. Delete one of them.',
          )
        })
        throw new Error(EMAIL_GONE)
      }
      return saved
    },
    // Refused halfway, there may be one more or one fewer than there was.
    onSettled: refresh,
  })
}

function useUploadAttachment(jobId: string, appId: string) {
  const refresh = useApplicationRefresh(jobId)
  return useMutation({
    mutationFn: ({
      file,
      ...options
    }: {
      file: File
      onUploadProgress?: (percent: number) => void
      signal?: AbortSignal
    }) => requests.uploadApplicationAttachment(jobId, appId, file, options),
    onSuccess: refresh,
  })
}

function useDeleteAttachment(jobId: string, appId: string) {
  const refresh = useApplicationRefresh(jobId)
  return useMutation({
    mutationFn: (attachmentId: string) =>
      requests.deleteApplicationAttachment(jobId, appId, attachmentId),
    onSuccess: refresh,
  })
}

/** Schedules, reschedules, cancels or completes interviews of one application. */
function useInterviewActions(jobId: string, appId: string) {
  const refresh = useApplicationRefresh(jobId)
  const schedule = useMutation({
    mutationFn: (body: InterviewBody) => requests.scheduleInterview(jobId, appId, body),
    onSuccess: refresh,
  })
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<InterviewBody> }) =>
      requests.updateInterview(jobId, appId, id, body),
    onSuccess: refresh,
  })
  const close = useMutation({
    mutationFn: ({
      id,
      action,
      body,
    }: {
      id: string
      action: 'cancel' | 'complete'
      body?: { note?: string; notify?: boolean }
    }) => requests.closeInterview(jobId, appId, id, action, body),
    onSuccess: refresh,
  })
  /** Not in the API yet: Undo after a cancellation, and Send reminder. */
  const followUp = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'restore' | 'remind' }) =>
      requests.followUpInterview(jobId, appId, id, action),
    onSuccess: refresh,
  })
  return { schedule, update, close, followUp }
}

/** Not in the API yet: the person's booking links and hours, and the links sent to a candidate. */
function useBookingActions(jobId: string, appId: string) {
  const queryClient = useQueryClient()
  const refresh = useApplicationRefresh(jobId)
  const refreshLinks = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.bookingLinks }),
      // A sent link shows the link's own title and length.
      queryClient.invalidateQueries({ queryKey: queryKeys.sentLinks(jobId, appId) }),
    ])
  const saveHours = useMutation({
    mutationFn: (availability: Availability) => requests.saveAvailability(availability),
    onSuccess: (saved) => queryClient.setQueryData(queryKeys.availability, saved),
  })
  const createLink = useMutation({
    mutationFn: (body: BookingLinkBody) => requests.createBookingLink(body),
    onSuccess: refreshLinks,
  })
  const updateLink = useMutation({
    mutationFn: ({ id, body }: { id: string; body: BookingLinkBody }) =>
      requests.updateBookingLink(id, body),
    onSuccess: refreshLinks,
  })
  /** The email goes first: a link the candidate never got isn't pending. */
  const send = useMutation({
    mutationFn: async ({ linkId, message }: { linkId: string; message: MessageBody }) => {
      await requests.sendApplicationEmail(jobId, appId, message)
      return requests.addSentLink(jobId, appId, linkId)
    },
    onSuccess: refresh,
  })
  const change = useMutation({
    mutationFn: ({
      id,
      action,
      note,
    }: {
      id: string
      action: 'cancel' | 'restore' | 'remind'
      note?: string
    }) => requests.changeSentLink(jobId, appId, id, action, note),
    onSuccess: refresh,
  })
  return { saveHours, createLink, updateLink, send, change }
}

/** Makes, edits, sends and withdraws offers of one application. */
/**
 * Runs one change to a contract and shows its answer at once. The rest of the
 * application (its emails, activity and stage) is read again.
 */
function useContractChange(jobId: string, appId: string) {
  const queryClient = useQueryClient()
  const refresh = useApplicationRefresh(jobId)
  return useMutation({
    mutationFn: (change: () => Promise<Contract>) => change(),
    onSuccess: (contract) => {
      queryClient.setQueryData<Contract[]>(queryKeys.contracts(jobId, appId), (all) =>
        all?.some((item) => item.id === contract.id)
          ? all.map((item) => (item.id === contract.id ? contract : item))
          : [contract, ...(all ?? [])],
      )
      void refresh()
    },
  })
}

function useSaveContractTemplate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: requests.saveContractTemplate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.offerTemplates }),
  })
}

/** The company's email templates: save (new or existing) and delete. */
function useEmailTemplateActions() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.emailTemplates })
  const save = useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: EmailTemplateBody }) =>
      requests.saveEmailTemplate(id, body),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: string) => requests.deleteEmailTemplate(id),
    onSuccess: refresh,
  })
  return { save, remove }
}

/** The person's own signatures: save (new or existing), delete, and Undo of a delete. */
function useSignatureActions() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.signatures })
  const save = useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: SignatureBody }) =>
      requests.saveSignature(id, body),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: string) => requests.deleteSignature(id),
    onSuccess: refresh,
  })
  const restore = useMutation({
    mutationFn: (id: string) => requests.restoreSignature(id),
    onSuccess: refresh,
  })
  return { save, remove, restore }
}

function useOfferTemplateActions() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.offerTemplates })
  const save = useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: { name: string; body: string } }) =>
      requests.saveOfferTemplate(id, body),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: string) => requests.deleteOfferTemplate(id),
    onSuccess: refresh,
  })
  return { save, remove }
}

/** Connects (or takes back) the person's own mailbox and calendar. */
function useMailboxActions() {
  const queryClient = useQueryClient()
  const connect = useMutation({
    mutationFn: (provider: MailboxProvider) => requests.connectMailbox(provider),
    onSuccess: (mailbox) => queryClient.setQueryData(queryKeys.mailbox, mailbox),
  })
  const disconnect = useMutation({
    mutationFn: () => requests.disconnectMailbox(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.mailbox }),
  })
  return { connect, disconnect }
}

function useSetEmailSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (replyTo: string) => requests.setEmailSettings(replyTo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.emailSettings }),
  })
}

/** The application's row as a list has it, from the first list that does. */
function listedRow(
  lists: ReadonlyArray<[QueryKey, ApplicantPages | undefined]>,
  appId: string,
): Applicant | undefined {
  return lists
    .flatMap(([, data]) => data?.pages ?? [])
    .flatMap((page) => page.items)
    .find((item) => item.id === appId)
}

/** The values `source` has for the keys `patch` sets. */
function valuesFor<T extends object>(source: T, patch: Partial<T>): Partial<T> {
  return Object.fromEntries(
    Object.keys(patch).map((key) => [key, source[key as keyof T]]),
  ) as Partial<T>
}

/** Sets fields of one application in every cached list (and the stage counts), and in its record. */
function applyApplicationChange(
  queryClient: QueryClient,
  jobId: string,
  appId: string,
  patch: Partial<Applicant> | undefined,
  recordPatch: Partial<ApplicantDetail> | undefined,
): void {
  const lists = queryClient.getQueriesData<ApplicantPages>({
    queryKey: [...queryKeys.applications(jobId), 'list'],
  })
  const listed = listedRow(lists, appId)
  if (patch && listed) {
    for (const [key, data] of lists) {
      if (!data) continue
      const filters = (key[5] ?? {}) as ListFilters
      let next = changeInList(data, filters, { ...listed, ...patch })
      // The stage tabs count from the unfiltered list.
      const first = next.pages[0]
      if (patch.stageId && first && Object.keys(filters).length === 0) {
        const stageCounts = shiftStageCount(first.stageCounts, listed.stageId, patch.stageId)
        next = { ...next, pages: [{ ...first, stageCounts }, ...next.pages.slice(1)] }
      }
      if (next !== data) queryClient.setQueryData(key, next)
    }
  }
  if (recordPatch) setRecord(queryClient, jobId, appId, recordPatch)
}

/**
 * Shows a change to one application at once, wherever it is cached: in every
 * list (joining or leaving the filtered ones) and in its own record. Returns
 * how to put back the fields it changed, and only those, so another change
 * still on its way stays on screen.
 */
function showApplicationChange(
  queryClient: QueryClient,
  jobId: string,
  appId: string,
  patch: Partial<Applicant>,
  recordExtra: Partial<ApplicantDetail> = {},
): () => void {
  const lists = queryClient.getQueriesData<ApplicantPages>({
    queryKey: [...queryKeys.applications(jobId), 'list'],
  })
  const listed = listedRow(lists, appId)
  const record = queryClient.getQueryData<ApplicantDetail>(queryKeys.application(jobId, appId))
  const recordPatch = { ...patch, ...recordExtra }
  const before = listed && valuesFor(listed, patch)
  const recordBefore = record && valuesFor(record, recordPatch)
  applyApplicationChange(queryClient, jobId, appId, patch, recordPatch)
  return () => applyApplicationChange(queryClient, jobId, appId, before, recordBefore)
}

function setRecord(
  queryClient: QueryClient,
  jobId: string,
  appId: string,
  patch: Partial<ApplicantDetail>,
): void {
  queryClient.setQueryData<ApplicantDetail>(
    queryKeys.application(jobId, appId),
    (record) => record && { ...record, ...patch },
  )
}

/**
 * Reloads the lists and what hangs off an application (its timeline, emails
 * and so on), but not the record itself: reading that is logged as opening it.
 * Only what is on screen reloads now; the rest when it is next shown.
 */
function refreshAround(queryClient: QueryClient, jobId: string): void {
  void queryClient.invalidateQueries({
    queryKey: queryKeys.applications(jobId),
    predicate: ({ queryKey }) =>
      queryKey[4] === 'list' || (queryKey[4] === 'one' && queryKey.length > 6),
  })
}

/** Whether a later change of the same kind to this application is still on its way. */
function laterPending(queryClient: QueryClient, scope: string, appId: string): boolean {
  const pending = queryClient.getMutationCache().findAll({
    status: 'pending',
    predicate: (mutation) =>
      mutation.options.scope?.id === scope &&
      (mutation.state.variables as { appId?: string } | undefined)?.appId === appId,
  })
  // The one asking is still pending while its own callbacks run.
  return pending.length > 1
}

/**
 * The options that make a change to one application show at once. Changes of
 * one kind are sent one at a time, in order, so quick clicks end where the
 * last one left. A failure puts the screen back, unless a later change is on
 * its way. Otherwise the record is set from the answer, and is not read again.
 * The lists reload once the last change has been answered, so a reload never
 * shows a change as undone while another is on its way. The answer is not
 * kept waiting for that reload, so its message shows at once.
 */
function optimisticApplication<TData, TVariables extends { appId: string }>(
  queryClient: QueryClient,
  jobId: string,
  kind: string,
  show: (variables: TVariables) => () => void,
  fromAnswer: (data: TData, variables: TVariables) => Partial<ApplicantDetail>,
  alsoReload: QueryKey[] = [],
) {
  const scope = `${kind}:${jobId}`
  const mutationKey = [...queryKeys.applications(jobId), 'change']
  return {
    mutationKey,
    scope: { id: scope },
    onMutate: async (variables: TVariables) => {
      await queryClient.cancelQueries({ queryKey: [...queryKeys.applications(jobId), 'list'] })
      return { undo: show(variables) }
    },
    onError: (_error: unknown, { appId }: TVariables, context?: { undo: () => void }) => {
      if (!laterPending(queryClient, scope, appId)) context?.undo()
    },
    onSuccess: (data: TData, variables: TVariables) => {
      if (!laterPending(queryClient, scope, variables.appId)) {
        setRecord(queryClient, jobId, variables.appId, fromAnswer(data, variables))
      }
    },
    onSettled: () => {
      // This change still counts until its callbacks are done.
      if (queryClient.isMutating({ mutationKey }) > 1) return
      refreshAround(queryClient, jobId)
      for (const queryKey of alsoReload) void queryClient.invalidateQueries({ queryKey })
    },
  }
}

/** Reloads what a pipeline change touches: the lists and counts, the open application, and the stages. */
function usePipelineRefresh(jobId: string): () => Promise<unknown> {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.applications(jobId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.stages(jobId) }),
    ])
}

interface MoveStageVariables {
  appId: string
  stage_id: string
  reason?: string
  note?: string
  /** False: no email about it. Not in the API yet, as in useDisqualifyApplication. */
  notify?: boolean
  /** Lets a rejection email still waiting go out, which moving them back would stop. */
  keep_email?: boolean
}

/**
 * Moves an application to one of its job's stages (Hired decides it). The
 * row moves at once; the stages reload after, for their counts.
 */
function useMoveApplicationStage(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ appId, ...body }: MoveStageVariables) =>
      requests.moveApplicationStage(jobId, appId, body),
    ...optimisticApplication(
      queryClient,
      jobId,
      'move',
      ({ appId, stage_id }: MoveStageVariables) =>
        showApplicationChange(queryClient, jobId, appId, { stageId: stage_id }),
      (result: Awaited<ReturnType<typeof requests.moveApplicationStage>>, { stage_id }) => ({
        stageId: result.stage_id || stage_id,
        ...(result.status ? { status: toStatus(result.status) } : {}),
        ...(result.decided_at ? { decidedAt: result.decided_at } : {}),
      }),
      [queryKeys.stages(jobId)],
    ),
  })
}

/**
 * Disqualifies an application. A flagged one is rejected through its review;
 * any other moves to the job's Disqualified stage. The reason is a code from
 * the server's list.
 */
function useDisqualifyApplication(jobId: string) {
  const refresh = usePipelineRefresh(jobId)
  return useMutation({
    mutationFn: async ({
      appId,
      status,
      canDecide,
      stageId,
      reason,
      note,
      message,
      notify,
    }: {
      appId: string
      status: ApplicationStatus
      canDecide: boolean
      /** The job's Disqualified stage. */
      stageId: string
      reason: string
      note?: string
      /** Written to the candidate instead of the standard email. */
      message?: MessageBody
      /**
       * False: no email at all. Not in the API yet: the server sends the
       * standard email when status emails are on (the mock API honours it).
       */
      notify?: boolean
    }): Promise<void> => {
      const plan = disqualifyPlan(status, canDecide)
      if (!plan) throw new Error('This application cannot be disqualified.')
      if (plan.kind === 'review') {
        await requests.reviewApplication(jobId, appId, {
          decision: 'reject',
          reason,
          note,
          message,
        })
        return
      }
      await requests.moveApplicationStage(jobId, appId, {
        stage_id: stageId,
        reason,
        note,
        message,
        ...(notify === false ? { notify: false } : {}),
      })
    },
    onSettled: refresh,
  })
}

/** Moves several applications to one stage. The result says which of them were refused. */
function useBulkMoveStage(jobId: string) {
  const refresh = usePipelineRefresh(jobId)
  return useMutation({
    mutationFn: async ({
      messages,
      notify,
      ...body
    }: {
      application_ids: string[]
      stage_id: string
      reason?: string
      note?: string
      /** Each candidate's own email, by application. The API takes one for all, so they go one by one. */
      messages?: ReadonlyMap<string, MessageBody>
      /** False: no email at all. Not in the API yet, as for one candidate. */
      notify?: boolean
    }) => {
      if (!messages) {
        return requests.bulkMoveStage(jobId, {
          ...body,
          ...(notify === false ? { notify: false } : {}),
        })
      }
      const results = await inBatches(body.application_ids, (id) =>
        requests
          .bulkMoveStage(jobId, { ...body, application_ids: [id], message: messages.get(id) })
          .catch(() => [{ applicationId: id, ok: false, reason: '' }]),
      )
      return results.flat()
    },
    onSettled: refresh,
  })
}

/** The most applications the API moves at once. */
const MOST_MOVED = 100

/**
 * Moves applications of several jobs, each to a stage of its own job. The API
 * moves those of one job at a time. Answers for each application; it only
 * fails when nothing went through.
 */
function useMoveAcrossJobs() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      moves,
      messages,
      notify,
      reason,
      note,
    }: {
      moves: ReadonlyArray<{ jobId: string; stageId: string; ids: ReadonlyArray<string> }>
      reason?: string
      note?: string
      /** Each candidate's own email, by application. The API takes one for all, so they go one by one. */
      messages?: ReadonlyMap<string, MessageBody>
      /** False: no email at all. Not in the API yet, as for one candidate. */
      notify?: boolean
    }): Promise<Array<{ id: string; ok: boolean }>> => {
      const size = messages ? 1 : MOST_MOVED
      const parts = moves.flatMap(({ jobId, stageId, ids }) =>
        Array.from({ length: Math.ceil(ids.length / size) }, (_, index) => ({
          jobId,
          stageId,
          ids: ids.slice(index * size, (index + 1) * size),
        })),
      )
      const answers = await inBatches(parts, ({ jobId, stageId, ids }) =>
        requests
          .bulkMoveStage(jobId, {
            application_ids: [...ids],
            stage_id: stageId,
            reason,
            note,
            ...(messages ? { message: messages.get(ids[0]!) } : {}),
            ...(notify === false ? { notify: false } : {}),
          })
          .then(
            (results) => ({
              results: results.map(({ applicationId: id, ok }) => ({ id, ok })),
              cause: undefined,
            }),
            (cause: unknown) => ({ results: ids.map((id) => ({ id, ok: false })), cause }),
          ),
      )
      const failed = answers.find(({ cause }) => cause !== undefined)
      if (failed && answers.every(({ cause }) => cause !== undefined)) throw failed.cause
      return answers.flatMap(({ results }) => results)
    },
    onSettled: (_, __, { moves }) =>
      Promise.all([
        refreshJobs(
          queryClient,
          moves.map(({ jobId }) => jobId),
        ),
        ...moves.map(({ jobId }) =>
          queryClient.invalidateQueries({ queryKey: queryKeys.stages(jobId) }),
        ),
      ]),
  })
}

/** Adds a custom stage, renames or removes one, or sets the order of the open ones. */
function useCreateStage(jobId: string) {
  const refresh = usePipelineRefresh(jobId)
  return useMutation({
    mutationFn: (name: string) => requests.createStage(jobId, name),
    onSuccess: refresh,
  })
}

function useRenameStage(jobId: string) {
  const refresh = usePipelineRefresh(jobId)
  return useMutation({
    mutationFn: ({ stageId, name }: { stageId: string; name: string }) =>
      requests.renameStage(jobId, stageId, name),
    onSuccess: refresh,
  })
}

function useDeleteStage(jobId: string) {
  const refresh = usePipelineRefresh(jobId)
  return useMutation({
    mutationFn: (stageId: string) => requests.deleteStage(jobId, stageId),
    onSuccess: refresh,
  })
}

function useReorderStages(jobId: string) {
  const refresh = usePipelineRefresh(jobId)
  return useMutation({
    mutationFn: (stageIds: string[]) => requests.reorderStages(jobId, stageIds),
    onSuccess: refresh,
  })
}

/** Notes: each change reloads the notes, the timeline and the note count in the list. */
function useApplicationNoteActions(jobId: string, appId: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.applications(jobId) })
  const add = useMutation({
    mutationFn: (note: NoteBody) => requests.addApplicationNote(jobId, appId, note),
    onSuccess: refresh,
  })
  const edit = useMutation({
    mutationFn: ({ noteId, note }: { noteId: string; note: NoteBody }) =>
      requests.editApplicationNote(jobId, appId, noteId, note),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (noteId: string) => requests.deleteApplicationNote(jobId, appId, noteId),
    onSuccess: refresh,
  })
  /** Not in the API yet: Undo after a delete, and a file to go with a note. */
  const restore = useMutation({
    mutationFn: (noteId: string) => requests.restoreApplicationNote(jobId, appId, noteId),
    onSuccess: refresh,
  })
  const upload = useMutation({
    mutationFn: (file: File) => requests.uploadNoteFile(jobId, appId, file),
  })
  return { add, edit, remove, restore, upload }
}

/** Replaces an application's tags. They show at once; the answer then says which were kept. */
function useSetApplicationTags(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ appId, tagIds }: { appId: string; tagIds: string[] }) =>
      requests.setApplicationTags(jobId, appId, tagIds),
    ...optimisticApplication(
      queryClient,
      jobId,
      'tags',
      ({ appId, tagIds }: { appId: string; tagIds: string[] }) => {
        const record = queryClient.getQueryData<ApplicantDetail>(
          queryKeys.application(jobId, appId),
        )
        const known = new Map(
          [...(queryClient.getQueryData<Tag[]>(queryKeys.tags) ?? []), ...(record?.tags ?? [])].map(
            (tag) => [tag.id, tag],
          ),
        )
        const tags = tagIds.flatMap((id) => known.get(id) ?? [])
        return showApplicationChange(queryClient, jobId, appId, { tagIds }, { tags })
      },
      (tags: Tag[]) => ({ tags, tagIds: tags.map((tag) => tag.id) }),
    ),
  })
}

/** Sets who looks after an application, for the whole team. Shows it at once. */
function useSetAssignees(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ appId, userIds }: { appId: string; userIds: string[] }) =>
      requests.setAssignees(jobId, appId, userIds),
    ...optimisticApplication(
      queryClient,
      jobId,
      'assignees',
      ({ appId, userIds }: { appId: string; userIds: string[] }) =>
        showApplicationChange(queryClient, jobId, appId, { assigneeIds: userIds }),
      (assigneeIds: string[]) => ({ assigneeIds }),
    ),
  })
}

/**
 * Changes what the team added to an application's contact details. The change
 * is made to the list as it is then, so an Undo keeps what was added since.
 */
function useChangeContactInfo(jobId: string, appId: string) {
  const queryClient = useQueryClient()
  const key = queryKeys.application(jobId, appId)
  return useMutation({
    mutationFn: (change: (items: ContactInfo[]) => ContactInfo[]) => {
      const record = queryClient.getQueryData<ApplicantDetail>(key)
      return requests.setContactInfo(jobId, appId, change(record?.contactInfo ?? []))
    },
    // One at a time, each on top of the last.
    scope: { id: `contact-info-${appId}` },
    onSuccess: (contactInfo) => {
      queryClient.setQueryData<ApplicantDetail>(key, (record) =>
        record ? { ...record, contactInfo } : record,
      )
      void queryClient.invalidateQueries({ queryKey: queryKeys.activity(jobId, appId) })
    },
  })
}

/** Changes a candidate's name, email and phone. Not in the API yet. */
function useEditApplication(jobId: string, appId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (fields: CandidateFields) => requests.editApplication(jobId, appId, fields),
    onSuccess: (detail) => {
      queryClient.setQueryData(queryKeys.application(jobId, appId), detail)
      refreshAround(queryClient, jobId)
    },
  })
}

type JobChange =
  | { kind: 'move'; appId: string; toJobId: string }
  /** Undo of a move: `toJobId` is where they went. */
  | { kind: 'moveBack'; appId: string; toJobId: string }
  | { kind: 'delete' | 'restore'; appId: string }

/**
 * Takes a candidate out of this job, to another one or for good, and puts them
 * back. Not in the API yet. Their own record isn't read again: they are gone
 * from here, and the panel may still be sliding out.
 */
function useLeaveJob(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (change: JobChange) => {
      const { appId } = change
      if (change.kind === 'move') return requests.changeApplicationJob(jobId, appId, change.toJobId)
      if (change.kind === 'moveBack') return requests.undoApplicationJob(change.toJobId, appId)
      if (change.kind === 'delete') return requests.deleteApplication(jobId, appId)
      return requests.restoreApplication(jobId, appId)
    },
    onSuccess: (_, change) => {
      const stale: QueryKey[] = [
        [...queryKeys.applications(jobId), 'list'],
        queryKeys.stages(jobId),
        queryKeys.jobs,
      ]
      if ('toJobId' in change)
        stale.push(queryKeys.applications(change.toJobId), queryKeys.stages(change.toJobId))
      for (const queryKey of stale) void queryClient.invalidateQueries({ queryKey })
    },
  })
}

/** Copies a candidate to another job. This job keeps them as they are. Not in the API yet. */
function useCopyToJob(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ appId, toJobId }: { appId: string; toJobId: string }) =>
      requests.copyApplication(jobId, appId, toJobId),
    onSuccess: (_, { toJobId }) => refreshApplicants(queryClient, toJobId),
  })
}

/** Undo of a copy: takes it out of the job it was added to. */
function useRemoveCopy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ copyId, toJobId }: { copyId: string; toJobId: string }) =>
      requests.deleteApplication(toJobId, copyId),
    onSuccess: (_, { toJobId }) => refreshApplicants(queryClient, toJobId),
  })
}

/** Reads a job's applicants again, and the counts on the jobs page. */
function refreshApplicants(queryClient: QueryClient, jobId: string): void {
  for (const queryKey of [queryKeys.applications(jobId), queryKeys.stages(jobId), queryKeys.jobs]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

/** Follows or unfollows an application. The star changes at once. */
function useFollowApplication(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ appId, follow }: { appId: string; follow: boolean }) =>
      requests.followApplication(jobId, appId, follow),
    ...optimisticApplication(
      queryClient,
      jobId,
      'follow',
      ({ appId, follow }: { appId: string; follow: boolean }) =>
        showApplicationChange(queryClient, jobId, appId, { followed: follow }),
      (_: void, { follow }) => ({ followed: follow }),
    ),
  })
}

/** Follows or unfollows applications of several jobs. Answers with those that failed, and why. */
function useFollowAcrossJobs() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      applications,
      follow,
    }: {
      applications: ReadonlyArray<{ appId: string; jobId: string }>
      follow: boolean
    }) => {
      const causes = await inBatches(applications, ({ appId, jobId }) =>
        requests.followApplication(jobId, appId, follow).then(
          () => null,
          (cause: unknown) => ({ appId, cause }),
        ),
      )
      const failed = causes.filter((item) => item !== null)
      return { failed: failed.map(({ appId }) => appId), cause: failed[0]?.cause }
    },
    onSettled: (_, __, { applications }) =>
      refreshJobs(
        queryClient,
        applications.map(({ jobId }) => jobId),
      ),
  })
}

/** A new company tag. It joins the cached list straight away, so it can be applied at once. */
function useCreateTag() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; color: string }) => requests.createTag(body),
    onSuccess: (tag) => {
      queryClient.setQueryData<Tag[]>(queryKeys.tags, (tags) => tags && [...tags, tag])
      return queryClient.invalidateQueries({ queryKey: queryKeys.tags })
    },
  })
}

/**
 * Confirms or withdraws one compliance gate on the revision the page shows, then reloads the job,
 * its gates and the publish check. A refused one reloads them too: the job has changed, so the
 * gate has to be read, and ticked, again. The page takes no other tick until this is done, or
 * someone could confirm wording they haven't seen.
 */
function useConfirmGate(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      gateId,
      confirmed,
      revision,
    }: {
      gateId: string
      confirmed: boolean
      revision?: number
    }) => requests.confirmComplianceGate(jobId, gateId, confirmed, revision),
    onSettled: async () => {
      const shown = queryClient.getQueryData<ApiJobView>(queryKeys.job(jobId))
      // The job first: gates read after it can only be newer, and a tick on those is refused.
      await queryClient.invalidateQueries({ queryKey: queryKeys.job(jobId) })
      await queryClient.invalidateQueries({ queryKey: queryKeys.compliance(jobId) })
      // Still the old gates, so they keep the old revision: a tick is refused, and reloads again.
      if (queryClient.getQueryState(queryKeys.compliance(jobId))?.status === 'error') {
        queryClient.setQueryData(queryKeys.job(jobId), shown)
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.publishCheck(jobId) })
    },
  })
}

/** Replaces a draft's screening rules, then reloads them and the publish check. */
function useSetScreeningRules(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ body, revision }: { body: ApiRulesBody; revision?: number }) =>
      requests.setScreeningRules(jobId, body, revision),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.job(jobId) })
      await queryClient.invalidateQueries({ queryKey: queryKeys.screeningRules(jobId) })
      await queryClient.invalidateQueries({ queryKey: queryKeys.publishCheck(jobId) })
    },
  })
}

/** Runs a company-setup write and puts the answer straight into the cache. */
function useCompanySetupWrite<Input>(write: (input: Input) => Promise<ApiCompanySetup>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: write,
    onSuccess: (setup) => {
      queryClient.setQueryData(queryKeys.companySetup, setup)
      // What a job can publish with depends on this, so the checks are read again.
      return queryClient.invalidateQueries({ queryKey: ['jobs', 'one'] })
    },
  })
}

function useAcceptAgreements() {
  return useCompanySetupWrite(requests.acceptAgreements)
}

function useRecordDpia() {
  return useCompanySetupWrite(requests.recordDpia)
}

function useSetPrivacyContact() {
  return useCompanySetupWrite(requests.setPrivacyContact)
}

/** Runs a verification write and puts the new state straight into the cache. */
function useKybWrite<Input>(write: (input: Input) => Promise<ApiKybState>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: write,
    onSuccess: (state) => {
      queryClient.setQueryData(queryKeys.kyb, state)
      return queryClient.invalidateQueries({ queryKey: ['jobs', 'one'] })
    },
  })
}

function useSubmitKyb() {
  return useKybWrite(requests.submitKyb)
}

function useRequestKybReview() {
  return useKybWrite<void>(() => requests.requestKybReview())
}

function useRetryKyb() {
  return useKybWrite(requests.retryKyb)
}

function useChangeKybCountry() {
  return useKybWrite(requests.changeKybCountry)
}

function useConfirmKybAddress() {
  return useKybWrite(requests.confirmKybAddress)
}

function useConfirmKybName() {
  return useKybWrite<void>(() => requests.confirmKybName())
}

function useSetAutomatedScreening() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: requests.setAutomatedScreening,
    onSuccess: (settings) => {
      queryClient.setQueryData(queryKeys.hiringSettings, settings)
      // The company's DPIA view and each job's checks depend on it.
      void queryClient.invalidateQueries({ queryKey: queryKeys.companySetup })
      return queryClient.invalidateQueries({ queryKey: ['jobs', 'one'] })
    },
  })
}

function useSetApplicantSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: requests.setApplicantSettings,
    onSuccess: (settings) => queryClient.setQueryData(queryKeys.applicantSettings, settings),
  })
}

function useSignup() {
  return useMutation({ mutationFn: requests.signup })
}

function useUpdateSignupEmail() {
  return useMutation({ mutationFn: requests.updateSignupEmail })
}

function useVerifyEmail() {
  return useMutation({ mutationFn: requests.verifyEmail })
}

function useResendVerification() {
  return useMutation({ mutationFn: requests.resendVerification })
}

function useLogin() {
  return useMutation({ mutationFn: requests.login })
}

function useRequestLoginOtp() {
  return useMutation({ mutationFn: requests.requestLoginOtp })
}

function useVerifyLoginOtp() {
  return useMutation({ mutationFn: requests.verifyLoginOtp })
}

function useVerifyLoginTotp() {
  return useMutation({ mutationFn: requests.verifyLoginTotp })
}

function useForgotPassword() {
  return useMutation({ mutationFn: requests.forgotPassword })
}

function useResetPassword() {
  return useMutation({ mutationFn: requests.resetPassword })
}

function useAcceptInvite() {
  return useMutation({ mutationFn: requests.acceptInvite })
}

function useEnrollTotp() {
  return useMutation({ mutationFn: requests.enrollTotp })
}

function useConfirmTotp() {
  return useMutation({ mutationFn: requests.confirmTotp })
}

function useDisableTotp() {
  return useMutation({ mutationFn: requests.disableTotp })
}

function useInviteTeammate() {
  return useMutation({ mutationFn: requests.inviteTeammate })
}

/**
 * Saving a step returns the progress it produced. Writing that straight into the
 * cached `/onboarding/status` keeps the two in step: without it the next page
 * asks for status, is handed the pre-save answer, and sends the user back to the
 * step they just finished until the query happens to refetch.
 */
function useOnboardingStep<TPayload, TData extends { onboarding?: OnboardingProgressSummary }>(
  mutationFn: (payload: TPayload) => Promise<TData>,
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      if (!data.onboarding) {
        // Nothing authoritative came back; refetch rather than trust the cache.
        void queryClient.invalidateQueries({ queryKey: queryKeys.onboardingStatus })
        return
      }
      queryClient.setQueryData<ProductOnboardingStatusData>(
        queryKeys.onboardingStatus,
        (previous) => ({ ...previous, ...data.onboarding }) as ProductOnboardingStatusData,
      )
      // The progress above is all a save returns. The saved answers themselves
      // (`profile`, `address`) come with the full status, which a step shows
      // again when someone goes Back to it, so fetch that too. The cache already
      // holds the new progress, so no page waits on this.
      void queryClient.invalidateQueries({ queryKey: queryKeys.onboardingStatus })
    },
  })
}

function useUpsertProfile() {
  return useOnboardingStep(requests.upsertProfile)
}

function useUpsertAddress() {
  return useOnboardingStep(requests.upsertAddress)
}

function useUpsertBusiness() {
  return useOnboardingStep(requests.upsertBusiness)
}

/** Canonical compliance step; `useUpsertBusiness` hits the deprecated alias. */
function useUpsertCompliance() {
  return useOnboardingStep(requests.upsertCompliance)
}

function useCompleteOnboarding() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: requests.completeOnboarding,
    // Finishing changes status wholesale, so take it fresh from the server.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.onboardingStatus })
    },
  })
}

export {
  useSetApplicantSettings,
  useSetAutomatedScreening,
  useAcceptAgreements,
  useChangeKybCountry,
  useConfirmKybAddress,
  useConfirmKybName,
  useRecordDpia,
  useRetryKyb,
  useSetPrivacyContact,
  useRequestKybReview,
  useSubmitKyb,
  useConfirmGate,
  useSetScreeningRules,
  useBulkMoveStage,
  useCreateStage,
  useCreateTag,
  useDeleteStage,
  useDisqualifyApplication,
  useFollowAcrossJobs,
  useFollowApplication,
  useMoveAcrossJobs,
  useMoveApplicationStage,
  useApplicationNoteActions,
  useRenameStage,
  useReorderStages,
  useSetApplicationTags,
  useSetAssignees,
  useChangeContactInfo,
  useEditApplication,
  useLeaveJob,
  useCopyToJob,
  useRemoveCopy,
  useSendApplicationEmail,
  useCancelBulkEmail,
  useSendBulkEmail,
  usePreviewApplicationEmail,
  useCancelApplicationEmail,
  useForwardApplicationEmail,
  useEditScheduledEmail,
  useUploadAttachment,
  useDeleteAttachment,
  useInterviewActions,
  useBookingActions,
  useContractChange,
  useSaveContractTemplate,
  useEmailTemplateActions,
  useSignatureActions,
  useOfferTemplateActions,
  useSetEmailSettings,
  useMailboxActions,
  useSignOffer,
  useDeclineOffer,
  useReviewApplication,
  useAcceptInvite,
  useConfirmTotp,
  useDisableTotp,
  useEnrollTotp,
  useForgotPassword,
  useInviteTeammate,
  useRequestLoginOtp,
  useResetPassword,
  useVerifyLoginOtp,
  useVerifyLoginTotp,
  useCompleteOnboarding,
  useLogin,
  useResendVerification,
  useSignup,
  useSubmitApplication,
  useUpdateSignupEmail,
  useUpsertAddress,
  useUpsertBusiness,
  useUpsertCompliance,
  useUpsertProfile,
  useVerifyEmail,
}
