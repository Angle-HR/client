'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'

import { nameVariables } from '@/components/applications/email-composer'
import { useAnchor } from '@/components/applications/events/pickers'
import { AnswerField } from '@/components/contracts/answer-field'
import { ContractDocumentView } from '@/components/contracts/contract-document'
import {
  CollaboratorsMenu,
  MenuUnder,
  MoreMenu,
  SignaturesMenu,
} from '@/components/contracts/contract-menus'
import { ContractSetup } from '@/components/contracts/contract-setup'
import { useFieldEditing } from '@/components/contracts/field-editing'
import { FieldsPanel } from '@/components/contracts/fields-panel'
import { OfferMailDialog } from '@/components/contracts/offer-mail-dialog'
import { QuestionDialog } from '@/components/contracts/question-dialog'
import { ScaledPage } from '@/components/contracts/scaled-page'
import { SignatureDialog } from '@/components/contracts/signature-dialogs'
import {
  ChooseTemplateDialog,
  SaveContractTemplateDialog,
} from '@/components/contracts/template-dialogs'
import { WithdrawDialog } from '@/components/contracts/withdraw-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { InviteModal } from '@/components/jobs/create/permission-modals'
import { JobToast, type JobToastState } from '@/components/jobs/job-toast'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { AvatarStack, Button, IconButton, Skeleton, Stepper, TextButton } from '@/components/ui'
import { CANDIDATE_PARAM } from '@/lib/applications/candidate-link'
import { backToCandidates } from '@/lib/candidates/links'
import {
  CONTRACT_TYPES,
  companySigner,
  currentContract,
  fromContractDocument,
  fromOfferDetails,
  payText,
  type Contract,
  type ContractBody,
  type ContractField,
  type ContractRef,
} from '@/lib/contracts/contract'
import { allSigned, contractBanner, type BannerAction } from '@/lib/contracts/contract-banner'
import { contractPreviewPath, leaveNote } from '@/lib/contracts/paths'
import { documentFrom, templateBody, type ContractTemplate } from '@/lib/contracts/templates'
import { useContractEdits, type ContractEdits } from '@/lib/contracts/use-contract-edits'
import { withdrawAndTell, withdrawnToast, type Withdrawal } from '@/lib/contracts/withdraw'
import { downloadFrom } from '@/lib/download'
import { apiMessage } from '@/lib/jobs/api'
import { useContractChange, useSaveContractTemplate } from '@/lib/mutations'
import {
  useApplication,
  useContractTemplates,
  useContracts,
  useHiringMe,
  useJob,
  usePeople,
} from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'
import { toShortId } from '@/lib/short-id'
import { useCompanyAddress } from '@/lib/use-company-address'

import type { SignatureAnswer, SignatureQuestion } from '@/components/contracts/signature-dialogs'
import type { MessageBody } from '@/lib/applications/communications'
import type { ContractBanner } from '@/lib/contracts/contract-banner'
import type { JobManager } from '@/lib/jobs/types'

const SAVE_AFTER_MS = 600

const candidatesPath = (jobId: string): string => `/dashboard/jobs/${toShortId(jobId)}/applications`
/** The same page with the candidate open on it. */
const candidatePath = (jobId: string, appId: string): string =>
  `${candidatesPath(jobId)}?${CANDIDATE_PARAM}=${toShortId(appId)}`

/** The width under which the fields go over the contract. */
const NARROW = 760

/** A candidate's contract: set it up, put fields on it, have it signed and send it (Figma 11311:255839 on). */
function ContractEditor({ jobId, appId }: { jobId: string; appId: string }): ReactElement {
  const contracts = useContracts(jobId, appId)
  const application = useApplication(jobId, appId)
  const people = usePeople()
  const me = useHiringMe()
  const contract = contracts.data ? currentContract(contracts.data) : null
  // Kept through a discard, so its Undo and the toast outlive the draft.
  const failed = contracts.isError || application.isError

  if (failed || (contracts.data && !contract)) {
    // Not in Figma.
    return (
      <div className="m-auto flex flex-col items-center gap-[12px] p-[24px] text-center">
        <p className="text-body-s text-text-secondary">
          {failed ? 'We couldn’t open this contract.' : 'This candidate has no contract yet.'}
        </p>
        <TextButton size="md" href={candidatePath(jobId, appId)}>
          Back to the candidate
        </TextButton>
      </div>
    )
  }
  if (!contract || !application.data || !people.data || !me.data) return <EditorSkeleton />
  return (
    <Editor
      key={contract.id}
      jobId={jobId}
      appId={appId}
      contract={contract}
      candidateName={application.data.name}
      stageId={application.data.stageId}
      people={people.data}
      meId={me.data.user_id ?? ''}
      company={me.data.company_name ?? ''}
    />
  )
}

function EditorSkeleton(): ReactElement {
  return (
    <div aria-busy="true" aria-label="Loading the contract" className="flex flex-1 flex-col">
      <div className="h-[44px] shrink-0 border-b-[0.5px] border-border-transparent-medium" />
      <div className="mx-auto w-[800px] max-w-full p-[78px]">
        <Skeleton className="h-[600px] w-full" />
      </div>
    </div>
  )
}

/** What is typed on the page, as the server takes it. The words go on their own too, which is all the API keeps today. */
function bodyOf({ name, document }: ContractEdits): ContractBody {
  return {
    title: name.trim(),
    body: document?.body ?? '',
    document: document ? fromContractDocument(document) : null,
  }
}

const sameDocument = (a: ContractEdits['document'], b: ContractEdits['document']): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

/** What is open over the page. */
type Dialog =
  /** `to` is where they were going. */
  | { kind: 'close'; to: string }
  | { kind: 'discard' }
  | { kind: 'send-unsigned' }
  | { kind: 'send-waiting' }
  | { kind: 'mail' }
  | { kind: 'withdraw' }
  | { kind: 'undo-changes' }
  | { kind: 'templates' }
  | { kind: 'save-template' }
  | { kind: 'invite' }
  | { kind: 'signatures'; question: SignatureQuestion }

/** What Send Contract asks first: about signatures from the company, unless they are all in or it has gone out before. */
function sendStep(contract: Contract): Dialog {
  if (contract.status !== 'draft' || allSigned(contract)) return { kind: 'mail' }
  return { kind: contract.signers.length ? 'send-waiting' : 'send-unsigned' }
}

const CLOSED = ['signed', 'declined', 'withdrawn']

interface EditorProps {
  jobId: string
  appId: string
  contract: Contract
  candidateName: string
  stageId: string
  people: JobManager[]
  meId: string
  company: string
}

function Editor({
  jobId,
  appId,
  contract,
  candidateName,
  stageId,
  people,
  meId,
  company,
}: EditorProps): ReactElement {
  const router = useRouter()
  const queryClient = useQueryClient()
  const job = useJob(jobId).data
  const templates = useContractTemplates().data ?? []
  const address = useCompanyAddress() ?? ''
  const change = useContractChange(jobId, appId)
  const saveTemplate = useSaveContractTemplate()

  // As it was opened: what Discard goes back to, and whether it was a draft from before.
  const [opened] = useState(contract)
  const start: ContractEdits = { name: opened.name, document: opened.document }
  const { edits, edit, undo, redo, reset } = useContractEdits(start)
  const [saved, setSaved] = useState(edits)
  const [upload, setUpload] = useState<{ file: File; progress: number; failed: boolean } | null>(
    null,
  )
  const uploading = useRef<AbortController | null>(null)
  // `?send=1` is Send, pressed on the candidate's Offers list.
  const sendAsked = useSearchParams().get('send') === '1'
  const [dialog, setDialog] = useState<Dialog | null>(() =>
    sendAsked && opened.document ? sendStep(opened) : null,
  )
  const [toast, setToast] = useState<JobToastState | null>(() =>
    opened.status === 'failed'
      ? { id: 1, kind: 'error', message: 'Contract delivery failed' }
      : null,
  )
  // Open once there's a contract to put fields on (the user's call, 31 Dec;
  // Figma has it open from the start), and closed once it has gone out.
  const [panel, setPanel] = useState(opened.status === 'draft' && opened.document !== null)
  // Not in Figma: with no room for both, the panel goes over the contract.
  const [narrow, setNarrow] = useState(false)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!body.current || typeof ResizeObserver === 'undefined') return
    let was = false
    const observer = new ResizeObserver(([entry]) => {
      const is = (entry?.contentRect.width ?? NARROW) < NARROW
      if (is === was) return
      was = is
      setNarrow(is)
      if (is) setPanel(false)
    })
    observer.observe(body.current)
    return () => observer.disconnect()
  }, [])
  const [highlighted, setHighlighted] = useState(false)
  // Everyone from the company has signed: it's shown as signed until Edit is pressed.
  const [reopened, setReopened] = useState(false)
  const [templateSaved, setTemplateSaved] = useState(false)
  const [now] = useState(() => Date.now())
  const page = useRef<HTMLDivElement>(null)

  const more = useAnchor<HTMLButtonElement>()
  const signatures = useAnchor<HTMLButtonElement>()
  const team = useAnchor<HTMLButtonElement>()

  const ref: ContractRef = { jobId, appId, id: contract.id }
  const firstName = nameVariables(candidateName).first_name ?? candidateName
  const { document } = edits
  const ready = document !== null
  const [wasReady, setWasReady] = useState(ready)
  if (ready !== wasReady) {
    setWasReady(ready)
    setPanel(ready && !narrow)
  }
  const isDraft = contract.status === 'draft'
  const closed = CLOSED.includes(contract.status)
  const signedByAll = allSigned(contract)
  const reading = closed || (isDraft && signedByAll && !reopened)
  const settingUp = isDraft && !opened.document
  const meName = people.find((person) => person.id === meId)?.name ?? ''
  const signer = companySigner(contract)
  const names = {
    candidate: candidateName,
    company: signer?.name ?? meName,
  }

  const show = useCallback(
    (next: Omit<JobToastState, 'id'>): void => setToast({ ...next, id: Date.now() }),
    [],
  )
  const fail = (cause: unknown): void =>
    show({ kind: 'error', message: apiMessage(cause, 'That didn’t go through. Try again.') })

  // Saving as it's typed. The answer only carries what the server decides (`edited`).
  const save = useCallback(
    async (next: ContractEdits): Promise<void> => {
      const answer = await requests.updateContract({ jobId, appId, id: contract.id }, bodyOf(next))
      queryClient.setQueryData<Contract[]>(queryKeys.contracts(jobId, appId), (all) =>
        all?.map((item) => (item.id === answer.id ? answer : item)),
      )
      setSaved(next)
    },
    [jobId, appId, contract.id, queryClient],
  )
  const unsaved = edits !== saved && !closed && edits.name.trim() !== ''
  const [saveFailed, setSaveFailed] = useState(false)
  useEffect(() => {
    if (!unsaved || saveFailed) return
    const timer = window.setTimeout(() => {
      save(edits).catch(() => {
        // Waits for Try again, or the next edit, rather than asking over and over.
        setSaveFailed(true)
        show({
          kind: 'error',
          message: 'Your changes aren’t saved',
          detail: 'Check your connection. They stay on this page.',
          action: { label: 'Try again', onClick: () => setSaveFailed(false) },
        })
      })
    }, SAVE_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [edits, unsaved, saveFailed, save, show])

  // Leaving by a link before the timer: what is left goes out on the way.
  const leaving = useRef<(() => void) | null>(null)
  useEffect(() => {
    leaving.current = unsaved ? () => void save(edits).catch(() => undefined) : null
  })
  useEffect(() => () => leaving.current?.(), [])
  useEffect(() => {
    if (!unsaved) return
    const ask = (event: BeforeUnloadEvent): void => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [unsaved])

  async function flush(): Promise<void> {
    if (unsaved) await save(edits)
  }

  const update = (next: Partial<ContractEdits>, key?: string): void => {
    setSaveFailed(false)
    edit(next, key)
  }

  /** Takes the server's words over the ones here. */
  function take(next: Contract): void {
    const version = { name: next.name, document: next.document }
    reset(version)
    setSaved(version)
  }

  /** Runs one change after what's typed is saved, and says what it did, with its Undo. */
  function run(
    action: () => Promise<Contract>,
    toastFor: Omit<JobToastState, 'id'>,
    { words = false, after }: { words?: boolean; after?: () => void } = {},
  ): void {
    change.mutate(
      async () => {
        await flush()
        return action()
      },
      {
        onSuccess: (next) => {
          setDialog(null)
          if (words) take(next)
          after?.()
          const { undoId } = next
          show({
            ...toastFor,
            onUndo: undoId
              ? () =>
                  change.mutate(() => requests.undoContract(ref, undoId), {
                    onSuccess: (before) => {
                      if (words) take(before)
                    },
                    onError: fail,
                  })
              : undefined,
          })
        },
        onError: fail,
      },
    )
  }

  // The document: a file of their own, or a template with this offer's words in it.
  function uploadFile(file: File): void {
    uploading.current?.abort()
    const control = new AbortController()
    uploading.current = control
    setUpload({ file, progress: 0, failed: false })
    requests
      .uploadContractFile(ref, file, {
        signal: control.signal,
        onUploadProgress: (progress) => setUpload((current) => current && { ...current, progress }),
      })
      .then(
        (kept) => {
          setUpload(null)
          setTemplateSaved(false)
          update({
            document: { source: 'upload', templateId: '', body: '', file: kept, fields: [] },
          })
        },
        () => {
          if (!control.signal.aborted) setUpload({ file, progress: 0, failed: true })
        },
      )
  }
  useEffect(() => () => uploading.current?.abort(), [])

  function pickTemplate(template: ContractTemplate): void {
    const { details } = contract
    setTemplateSaved(false)
    update({
      document: documentFrom(template, {
        full_name: candidateName,
        company_name: company,
        company_address: address,
        start_date: details.startDate,
        job_title: details.jobTitle,
        contract_type:
          CONTRACT_TYPES.find(
            (option) => option.value === details.contractType,
          )?.label.toLowerCase() ?? '',
        compensation: payText(details),
      }),
    })
    setDialog(null)
  }

  async function downloadPdf(): Promise<void> {
    show({ kind: 'progress', message: 'Preparing PDF…' })
    try {
      await flush()
      const link = await requests.getOfferDocumentLink(jobId, appId, contract.id)
      if (!link.url) throw new Error('No link')
      await downloadFrom(link.url, link.filename || `${edits.name}.pdf`)
      setToast(null)
    } catch {
      show({
        kind: 'error',
        message: 'Couldn’t create the PDF.',
        action: { label: 'Try again', onClick: () => void downloadPdf() },
      })
    }
  }

  function preview(): void {
    // Opened by the click itself, or the browser blocks it; the page waits for the save.
    const tab = window.open('', '_blank')
    void flush()
      .catch(() => undefined)
      .then(() => {
        if (tab) tab.location.href = contractPreviewPath(jobId, appId)
      })
  }

  // Closing goes back to the candidate (the user's call, 31 Dec); the trail and
  // sending go to the job's candidates, as in Figma.
  const list = candidatesPath(jobId)
  // Opened over the Candidates page, both closing and sending go back to it.
  const opener = typeof window === 'undefined' ? null : backToCandidates(window.location.search)
  const candidate = opener ?? candidatePath(jobId, appId)
  const touched =
    settingUp || edits.name !== opened.name || !sameDocument(edits.document, opened.document)

  function close(to: string): void {
    if (isDraft && touched) setDialog({ kind: 'close', to })
    else router.push(to)
  }

  /** The draft again after it was thrown away: a new one with the same things in it. */
  const recreate = (): Promise<unknown> =>
    requests.createContract(jobId, appId, {
      ...bodyOf(edits),
      details: fromOfferDetails(contract.details),
    })
  const refreshList = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: queryKeys.applications(jobId) })

  async function discard(to: string): Promise<void> {
    try {
      await requests.discardContract(ref)
      setSaved(edits)
      // Not in Figma: that it went, and its Undo.
      leaveNote({ jobId, stageId, message: 'Draft discarded', undo: recreate })
      await refreshList()
      router.push(to)
    } catch (cause) {
      fail(cause)
    }
  }

  async function keepDraft(to: string): Promise<void> {
    try {
      await flush()
      leaveNote({
        jobId,
        stageId,
        message: 'Draft saved',
        undo: () =>
          settingUp ? requests.discardContract(ref) : requests.updateContract(ref, bodyOf(start)),
      })
      await refreshList()
      router.push(to)
    } catch (cause) {
      fail(cause)
    }
  }

  /** The closing question's Discard: what was done in this visit goes; an older draft stays as it was. */
  function dropChanges(to: string): void {
    if (settingUp) {
      void discard(to)
      return
    }
    change.mutate(() => requests.updateContract(ref, bodyOf(start)), {
      onSuccess: () => {
        setSaved(edits)
        router.push(to)
      },
      onError: fail,
    })
  }

  function sendMail(email: MessageBody, days: number, mailFailed: (cause: unknown) => void): void {
    change.mutate(
      async () => {
        await flush()
        return requests.sendContract(ref, { email, expires_in_days: days })
      },
      {
        onSuccess: ({ undoId }) => {
          setDialog(null)
          // The first time it goes, the page closes (Figma 11311:255406); a resend stays.
          if (isDraft) {
            leaveNote({
              jobId,
              stageId,
              message: 'Offer sent',
              undo: undoId ? () => requests.undoContract(ref, undoId) : undefined,
            })
            router.push(opener ?? list)
            return
          }
          show({
            kind: 'done',
            message: 'Offer sent',
            onUndo: undoId
              ? () => change.mutate(() => requests.undoContract(ref, undoId), { onError: fail })
              : undefined,
          })
        },
        onError: mailFailed,
      },
    )
  }

  function withdraw(withdrawal: Withdrawal): void {
    let missed = ''
    change.mutate(
      async () => {
        await flush()
        const done = await withdrawAndTell(ref, withdrawal)
        missed = done.missed
        return done.contract
      },
      {
        onSuccess: ({ undoId }) => {
          setDialog(null)
          show({
            ...withdrawnToast(missed),
            onUndo: undoId
              ? () => change.mutate(() => requests.undoContract(ref, undoId), { onError: fail })
              : undefined,
          })
        },
        onError: fail,
      },
    )
  }

  function answerSignatures(answer: SignatureAnswer): void {
    switch (answer.kind) {
      case 'request': {
        const asking = answer.people.map(
          (email) => people.find((person) => person.email === email)?.name ?? email,
        )
        return run(() => requests.requestSignatures(ref, answer.people), {
          kind: 'done',
          message: 'Signatures request sent',
          detail: `Request has been sent to ${new Intl.ListFormat('en-GB').format(asking)}`,
        })
      }
      case 'remind':
        return run(() => requests.remindSigners(ref, answer.signerId), {
          kind: 'done',
          message: answer.signerId ? 'Reminder sent' : 'Reminder sent to all',
        })
      case 'edit':
        return run(() => requests.updateSigner(ref, answer.signerId, answer.email), {
          kind: 'done',
          message: 'Invite resent',
        })
      case 'remove':
        return run(() => requests.removeSigners(ref, answer.signerId), {
          kind: 'done',
          message: answer.signerId ? 'Signature revoked' : 'Request cancelled',
        })
    }
  }

  function toggleCollaborator(person: JobManager): void {
    const { id } = person
    if (!id) return
    const had = contract.collaboratorIds
    const adding = !had.includes(id)
    const set = (ids: ReadonlyArray<string>) => () =>
      requests.updateContract(ref, { collaborator_ids: ids })
    change.mutate(set(adding ? [...had, id] : had.filter((item) => item !== id)), {
      onSuccess: () =>
        show({
          kind: 'done',
          message: adding ? `Invite sent to ${person.name}` : `${person.name} removed`,
          onUndo: () => change.mutate(set(had), { onError: fail }),
        }),
      onError: fail,
    })
  }

  async function inviteNew(emails: string[]): Promise<void> {
    const answers = await Promise.allSettled(
      emails.map((email) => requests.inviteTeammate({ email })),
    )
    const refused = answers.find((answer) => answer.status === 'rejected')
    setDialog(null)
    if (refused) fail(refused.reason)
    else show({ kind: 'done', message: 'Invite sent' })
  }

  function onBanner(key: BannerAction): void {
    switch (key) {
      case 'remind':
        return setDialog({ kind: 'signatures', question: { kind: 'remind-all' } })
      case 'undo-changes':
        return setDialog({ kind: 'undo-changes' })
      case 'resend':
      case 'fix-email':
        return setDialog({ kind: 'mail' })
      case 'download':
        return void downloadPdf()
      case 'onboard':
        return
    }
  }

  const fields = document?.fields ?? []
  const editing = useFieldEditing({
    page,
    fields,
    names,
    company,
    highlighted,
    onPaper: document?.source === 'upload',
    // Out of the way of where it's going.
    onHeld: () => narrow && setPanel(false),
    onChange: (next: ContractField[], key) =>
      document && update({ document: { ...document, fields: next } }, key),
  })

  const banner = ready
    ? contractBanner({ ...contract, document }, firstName, {
        now,
        draftReopened: opened.document !== null,
      })
    : null
  const asked = contract.signers.length > 0
  const answers = { ...contract.candidateValues, ...signer?.values }
  const collaborators = people.filter((person) =>
    contract.collaboratorIds.includes(person.id ?? ''),
  )
  const mine = people.find((person) => person.id === meId)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[44px] shrink-0 items-center justify-between gap-[12px] border-b-[0.5px] border-border-transparent-medium">
        {/* Leaving by the trail asks about a draft too, as the close button does. */}
        <div
          className="min-w-0"
          onClickCapture={(event) => {
            const link = (event.target as Element).closest('a')
            if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return
            event.preventDefault()
            event.stopPropagation()
            close(link.getAttribute('href') ?? list)
          }}
        >
          <Stepper
            aria-label="Breadcrumb"
            currentAs="page"
            steps={[
              // Figma has a plain "Candidates"; the user's call, 31 Dec, as on the job's list.
              { label: 'Jobs', href: '/dashboard/jobs', completed: true },
              {
                label: job
                  ? `${job.title}${job.applicant_count ? ` (${job.applicant_count})` : ''}`
                  : 'Job',
                href: list,
                completed: true,
              },
              { label: candidateName, completed: true, current: true },
            ]}
          />
        </div>
        <div className="shrink-0 px-[10px]">
          <IconButton
            variant="tertiary"
            size="md"
            aria-label="Close the contract"
            icon={<DashboardIcon name="x-mark-solid" size={14} />}
            onClick={() => close(candidate)}
          />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col p-[2px]">
        <div className="flex min-h-0 flex-1 flex-col rounded-lg-12 bg-bg-primary">
          <div className="flex min-h-[42px] shrink-0 flex-wrap items-center gap-x-[12px] gap-y-[4px] py-[6px] pr-[10px] pl-[18px]">
            {/* Not in Figma: on one row this side takes the spare room. On two, the buttons
                fill theirs, and More and the panel’s button stay at the right edge. */}
            <div className="flex min-w-0 grow-[9999] items-center gap-[4px]">
              <h1 className="shrink-0 text-body-s font-medium text-text-primary">New Contract</h1>
              <span aria-hidden="true" className="text-caption-m text-text-tertiary">
                ⋅
              </span>
              <p className="mr-[10px] min-w-0 truncate text-caption-m text-text-tertiary">
                {/* Not in Figma: the short one is for phones, where the other is cut off. */}
                <span className="sm:hidden">Auto-saved</span>
                <span className="max-sm:hidden">All edits will be auto-saved</span>
              </p>
              <div className="flex shrink-0 gap-[6px]">
                <IconButton
                  variant="tertiary"
                  size="md"
                  aria-label="Undo"
                  tooltip="Undo"
                  disabled={!undo || reading}
                  icon={<DashboardIcon name="undo-outline" size={14} />}
                  onClick={undo}
                />
                <IconButton
                  variant="tertiary"
                  size="md"
                  aria-label="Redo"
                  tooltip="Redo"
                  disabled={!redo || reading}
                  icon={<DashboardIcon name="redo-outline" size={14} />}
                  onClick={redo}
                />
              </div>
            </div>
            {/* Not in Figma: on a phone the buttons wrap as one run, not group by group. */}
            <div className="flex min-w-0 grow flex-wrap items-center gap-[6px] sm:gap-x-[12px]">
              <button
                ref={team.button}
                type="button"
                aria-label="Collaborators"
                aria-haspopup="listbox"
                aria-expanded={team.anchor !== null}
                onClick={team.toggle}
                className="flex cursor-pointer"
              >
                <AvatarStack
                  size={20}
                  maxVisible={4}
                  more={
                    <span className="flex size-[20px] items-center justify-center text-text-secondary">
                      <DashboardIcon name="plus-solid" size={12} />
                    </span>
                  }
                >
                  {(mine ? [mine, ...collaborators] : collaborators).map((person) => (
                    <PersonAvatar key={person.id} person={person} size={20} circular />
                  ))}
                </AvatarStack>
              </button>
              <div className="contents flex-wrap items-center gap-[6px] sm:flex sm:-mr-[6px]">
                <Button
                  variant="primary"
                  accent="blue"
                  size="sm"
                  disabled={!ready || closed}
                  onClick={() => setDialog(sendStep(contract))}
                >
                  Send Contract
                </Button>
                <Button
                  ref={signatures.button}
                  variant="secondary"
                  accent="blue"
                  size="sm"
                  disabled={!ready || contract.status === 'withdrawn'}
                  aria-haspopup={asked ? 'dialog' : undefined}
                  aria-expanded={asked ? signatures.anchor !== null : undefined}
                  onClick={() =>
                    asked
                      ? signatures.toggle()
                      : setDialog({ kind: 'signatures', question: { kind: 'request' } })
                  }
                >
                  {asked ? 'Manage signatures' : 'Request signatures'}
                </Button>
                {isDraft && signedByAll && !reopened ? (
                  <Button variant="secondary" size="sm" onClick={() => setReopened(true)}>
                    Edit
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" disabled={!ready} onClick={preview}>
                    Preview
                  </Button>
                )}
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-[6px] sm:gap-[12px]">
                <IconButton
                  ref={more.button}
                  variant="tertiary"
                  size="md"
                  aria-label="More actions"
                  aria-haspopup="listbox"
                  aria-expanded={more.anchor !== null}
                  icon={<DashboardIcon name="ellipsis-horizontal-solid" size={14} />}
                  onClick={more.toggle}
                />
                <span
                  aria-hidden="true"
                  className="hidden h-[22px] w-px bg-border-transparent-light sm:block"
                />
                <IconButton
                  variant="tertiary"
                  size="md"
                  aria-label={panel ? 'Hide the fields' : 'Show the fields'}
                  aria-expanded={panel && !reading}
                  disabled={reading}
                  icon={<DashboardIcon name="sidebar-right-outline" size={14} />}
                  onClick={() => setPanel(!panel)}
                />
              </div>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg-10 bg-bg-secondary">
            {banner ? <BannerRow banner={banner} onAction={onBanner} /> : null}
            <div ref={body} className="relative flex min-h-0 flex-1 overflow-hidden">
              <div
                className="@container min-w-0 flex-1 overflow-auto"
                onPointerDown={(event) => {
                  if (!(event.target as Element).closest('[data-field]')) editing.letGo()
                }}
              >
                {/* Figma's 78px round the 800px page, less of it as the room goes. */}
                <div className="flex w-full flex-col items-center gap-[32px] p-[clamp(16px,(100cqw-800px)/2,78px)]">
                  {settingUp ? (
                    <ContractSetup
                      document={document}
                      name={edits.name}
                      templates={templates}
                      upload={
                        upload && {
                          name: upload.file.name,
                          progress: upload.progress,
                          failed: upload.failed,
                        }
                      }
                      templateSaved={templateSaved}
                      onUpload={uploadFile}
                      onCancelUpload={() => {
                        uploading.current?.abort()
                        setUpload(null)
                      }}
                      onRetryUpload={() => upload && uploadFile(upload.file)}
                      onPickTemplate={pickTemplate}
                      onName={(name) => update({ name }, 'name')}
                      onDownload={() => void downloadPdf()}
                      onClear={() => update({ document: null })}
                      onSaveTemplate={() => setDialog({ kind: 'save-template' })}
                    />
                  ) : null}
                  {document ? (
                    <ScaledPage min={0.6}>
                      <ContractDocumentView
                        ref={page}
                        document={document}
                        title={edits.name}
                        onBodyChange={
                          reading
                            ? undefined
                            : (body) => update({ document: { ...document, body } }, 'body')
                        }
                        renderField={
                          reading
                            ? (field) => (
                                <AnswerField
                                  key={field.id}
                                  field={field}
                                  value={answers[field.id] ?? ''}
                                  names={names}
                                  company={company}
                                  signedOn={
                                    field.party === 'candidate'
                                      ? contract.signedAt
                                      : (signer?.signedAt ?? '')
                                  }
                                />
                              )
                            : editing.renderField
                        }
                      />
                    </ScaledPage>
                  ) : null}
                  {/* No help page yet. */}
                  <TextButton
                    size="md"
                    disabled
                    iconRight={<DashboardIcon name="arrow-top-right-on-square-outline" size={10} />}
                    iconRightSize={10}
                  >
                    Learn how to create and send Contract
                  </TextButton>
                </div>
              </div>
              <FieldsPanel
                open={panel && !reading}
                over={narrow}
                disabled={!ready}
                held={editing.held}
                onPickUp={editing.pickUp}
                onAdd={(party, kind) => {
                  editing.add(party, kind)
                  if (narrow) setPanel(false)
                }}
              />
            </div>
          </div>
        </div>
      </div>
      {editing.ghost}

      {team.anchor ? (
        <MenuUnder anchor={team.anchor} button={team.button} onClose={team.close}>
          <CollaboratorsMenu
            people={people.filter((person) => person.id !== meId)}
            ids={contract.collaboratorIds}
            onToggle={toggleCollaborator}
            onInviteNew={() => {
              team.close()
              setDialog({ kind: 'invite' })
            }}
          />
        </MenuUnder>
      ) : null}
      {signatures.anchor ? (
        <MenuUnder anchor={signatures.anchor} button={signatures.button} onClose={signatures.close}>
          <SignaturesMenu
            contract={contract}
            sendable={isDraft}
            onAsk={(question) => {
              signatures.close()
              setDialog({ kind: 'signatures', question })
            }}
            onSendWithout={() => {
              signatures.close()
              setDialog({ kind: 'send-waiting' })
            }}
          />
        </MenuUnder>
      ) : null}
      {more.anchor ? (
        <MenuUnder anchor={more.anchor} button={more.button} onClose={more.close}>
          <MoreMenu
            draft={isDraft}
            edited={contract.edited && !closed}
            canEdit={!reading}
            canWithdraw={!closed && contract.status !== 'expired'}
            highlighted={highlighted}
            people={people.filter((person) => person.id !== meId)}
            collaboratorIds={contract.collaboratorIds}
            templates={templates}
            templateId={document?.templateId ?? ''}
            canSaveTemplate={document !== null}
            onToggleCollaborator={toggleCollaborator}
            onInviteNew={() => setDialog({ kind: 'invite' })}
            onPickTemplate={pickTemplate}
            onAllTemplates={() => setDialog({ kind: 'templates' })}
            onSaveTemplate={() => setDialog({ kind: 'save-template' })}
            onHighlight={setHighlighted}
            onDownload={() => void downloadPdf()}
            onDiscard={() => setDialog({ kind: isDraft ? 'discard' : 'undo-changes' })}
            onWithdraw={() => setDialog({ kind: 'withdraw' })}
            onClose={more.close}
          />
        </MenuUnder>
      ) : null}

      {dialog?.kind === 'close' ? (
        <QuestionDialog
          title="Save offer letter as draft?"
          cancel="Discard"
          onCancel={() => dropChanges(dialog.to)}
          confirm="Save draft"
          pending={change.isPending}
          onConfirm={() => void keepDraft(dialog.to)}
          onClose={() => setDialog(null)}
        >
          {`The draft stays on ${firstName}’s profile, so you can come back and edit it any time.`}
        </QuestionDialog>
      ) : null}
      {dialog?.kind === 'discard' ? (
        <QuestionDialog
          title="Discard this draft?"
          cancel="Keep editing"
          confirm="Discard draft"
          danger
          onConfirm={() => void discard(candidate)}
          onClose={() => setDialog(null)}
        >
          Your changes to the offer letter will be lost. The template itself won’t change.
        </QuestionDialog>
      ) : null}
      {dialog?.kind === 'send-unsigned' ? (
        <QuestionDialog
          title="Send without company signatures?"
          cancel="Request signatures"
          onCancel={() => setDialog({ kind: 'signatures', question: { kind: 'request' } })}
          confirm="Send anyway"
          onConfirm={() => setDialog({ kind: 'mail' })}
          onClose={() => setDialog(null)}
        >
          {`No one from your company has signed ${firstName}’s contract yet. You can send it or ask the right people to sign first.`}
        </QuestionDialog>
      ) : null}
      {dialog?.kind === 'send-waiting' ? (
        <QuestionDialog
          title="Send contract without signatures"
          icon="envelope-solid"
          confirm="Send contract"
          onConfirm={() => setDialog({ kind: 'mail' })}
          onClose={() => setDialog(null)}
        >
          Are you sure you want to send the contract to the candidate without requiring a signature
          from team members?
        </QuestionDialog>
      ) : null}
      {dialog?.kind === 'undo-changes' ? (
        <QuestionDialog
          title="Undo your changes?"
          cancel="Keep editing"
          confirm="Undo changes"
          pending={change.isPending}
          onConfirm={() =>
            run(
              () => requests.revertContract(ref),
              { kind: 'done', message: 'Changes undone' },
              { words: true },
            )
          }
          onClose={() => setDialog(null)}
        >
          {`This restores the version ${firstName} received. Any edits since then will be lost.`}
        </QuestionDialog>
      ) : null}
      {dialog?.kind === 'mail' ? (
        <OfferMailDialog
          jobId={jobId}
          appId={appId}
          contractId={contract.id}
          candidateName={candidateName}
          pending={change.isPending}
          onSend={sendMail}
          onToast={show}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'withdraw' ? (
        <WithdrawDialog
          jobId={jobId}
          candidateName={candidateName}
          pending={change.isPending}
          onToast={show}
          onWithdraw={withdraw}
          onEdit={() => setDialog(null)}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'templates' ? (
        <ChooseTemplateDialog
          templates={templates}
          currentId={document?.templateId ?? ''}
          onChoose={pickTemplate}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'save-template' && document ? (
        <SaveContractTemplateDialog
          suggested={edits.name}
          isFile={document.source === 'upload'}
          saving={saveTemplate.isPending}
          error={saveTemplate.error ? apiMessage(saveTemplate.error) : undefined}
          onSave={(name, visibility) =>
            saveTemplate.mutate(templateBody(document, name, visibility), {
              onSuccess: () => {
                setDialog(null)
                setTemplateSaved(true)
                show({
                  kind: 'done',
                  message: 'Template saved',
                  detail: `Saved as “${name}”. Find it in Templates.`,
                })
              },
            })
          }
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'invite' ? (
        <InviteModal
          title="Invite new team members"
          person={null}
          sending={false}
          onSend={(emails) => void inviteNew(emails)}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'signatures' ? (
        <SignatureDialog
          question={dialog.question}
          candidate={firstName}
          people={people}
          pending={change.isPending}
          onAnswer={answerSignatures}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <JobToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}

/** The state of the contract, across the top (contract-banner.ts). */
const TONE: Record<ContractBanner['tone'], { row: string; icon: string }> = {
  plain: { row: '', icon: '' },
  paused: { row: 'bg-bg-table-paused', icon: 'text-bg-table-icon-paused' },
  open: { row: 'bg-bg-table-open', icon: 'text-bg-table-icon-open' },
  pin: { row: 'bg-bg-table-template-pin', icon: 'text-bg-table-icon-template-pin' },
  draft: { row: 'bg-bg-table-draft', icon: 'text-bg-table-icon-draft' },
}

function BannerRow({
  banner,
  onAction,
}: {
  banner: ContractBanner
  onAction: (key: BannerAction) => void
}): ReactElement {
  const tone = TONE[banner.tone]
  return (
    <div
      role="status"
      className={`flex min-h-[32px] shrink-0 flex-wrap items-center justify-center gap-[8px] border-b border-border-transparent-lighter px-[12px] ${tone.row}`}
    >
      {banner.icon ? (
        <span className={`inline-flex shrink-0 ${tone.icon}`}>
          <DashboardIcon name={banner.icon} size={14} />
        </span>
      ) : null}
      <span
        className={`text-body-xs font-medium ${banner.strong ? 'text-text-primary' : 'text-text-secondary'}`}
      >
        {banner.text}
      </span>
      {banner.actions.map((action) => (
        <TextButton
          key={action.key}
          size="sm"
          wrapped
          underline="never"
          // Onboarding has no page yet.
          disabled={action.key === 'onboard'}
          onClick={() => onAction(action.key)}
        >
          {action.label}
        </TextButton>
      ))}
    </div>
  )
}

export { ContractEditor }
