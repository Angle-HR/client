'use client'

import { useRouter } from 'next/navigation'
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react'

import { AddressField } from '@/components/applications/address-field'
import { EmailSubjectContext } from '@/components/applications/email-dialog'
import {
  FallbackPopover,
  TemplatesMenu,
  VariablesMenu,
} from '@/components/applications/email-menus'
import {
  AllTemplatesDialog,
  SaveTemplateDialog,
  type SaveTemplateValues,
  type TemplateStage,
} from '@/components/applications/email-template-dialogs'
import { MessageEditor, type MessageEditorHandle } from '@/components/applications/message-editor'
import { ScheduleMenu } from '@/components/applications/schedule-menu'
import { SignatureView } from '@/components/applications/signatures/signature-view'
import { SignaturesDialog } from '@/components/applications/signatures/signatures-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { BannerSmall, Button, Chip, Divider, IconButton, TextButton } from '@/components/ui'
import { FileUploadedItem } from '@/components/ui/file-upload'
import { FloatingInputSearch } from '@/components/ui/floating-input'
import { ScrollFade } from '@/components/ui/slots/slots'
import { isApiError } from '@/config/api-client'
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MAX_BYTES,
  MAX_ATTACHMENTS_PER_MESSAGE,
  attachmentFormat,
  bodyOf,
  formatFileSize,
  replySubject,
  type EmailTemplate,
  type Interview,
  type Message,
  type MessageBody,
} from '@/lib/applications/communications'
import {
  fillKnownVariables,
  fillVariables,
  variableProblems,
  variableTokens,
  type VariableData,
  type VariableProblem,
} from '@/lib/applications/email-variables'
import { sendTimeLabel, sendTimeProblem, type SendTime } from '@/lib/applications/send-later'
import { signatureOf, type Signature } from '@/lib/applications/signatures'
import { browserZone } from '@/lib/applications/time'
import { apiMessage, colourFor } from '@/lib/jobs/api'
import {
  useDeleteAttachment,
  useEditScheduledEmail,
  useEmailTemplateActions,
  useSendApplicationEmail,
  useSignatureActions,
  useUploadAttachment,
} from '@/lib/mutations'
import {
  useApplicationInterviews,
  useEmailTemplates,
  useHiringMe,
  useJob,
  usePeople,
  useSignatures,
  useStages,
} from '@/lib/queries'

import type { AnchorRect, Placement } from '@/components/jobs/floating'
import type { JobToastState } from '@/components/jobs/job-toast'
import type { StageKind } from '@/lib/applications/pipeline'

/**
 * Figma's Email compose window states (10262:119037): "First time" sits in the
 * tab with no box, "On-canvas" is a card in the thread, and Pop-out and Closed
 * are drawn over it.
 */
type ComposerSurface = 'plain' | 'card'

/** What is being written, with its variables still as `{{key}}`. */
interface EmailText {
  subject: string
  body: string
  templateId?: string
}

/** What Send hands over: the text, and the choices around it. */
interface EmailDraft extends EmailText {
  /** When it goes; left out to send now. */
  sendAt?: SendTime
  cc: string[]
  bcc: string[]
  /** The signature it ends with, cleaned. */
  signatureHtml?: string
}

/** A draft as it was when it was deleted, for Undo (Figma's "Draft deleted", 10670:735156). */
interface KeptDraft {
  text: EmailText
  cc: string[]
  bcc: string[]
  /** When it was to go, or null for now. */
  sendAt: SendTime | null
  /** The signature picked: none (null), or whichever is the default (undefined). */
  signature: string | null | undefined
  /** Its words, where they were changed for this email alone. */
  signatureWords?: string
}

interface ComposerFile {
  id: string
  filename: string
  contentType: string
  /** The file itself, while this window still has it: what Download saves. */
  file?: File
  /** Still on its way, or stopped on the way. */
  upload?: { progress: number; onRetry?: () => void }
}

interface ComposerFiles {
  attached: ReadonlyArray<ComposerFile>
  uploading: boolean
  onAdd: (file: File, fail: (cause: unknown) => void) => void
  onRemove: (id: string, fail: (cause: unknown) => void) => void
}

interface ComposerWindowProps {
  jobId: string
  /** Who it goes to, by name. More than one is a group: an email each, not one shared. */
  recipients: ReadonlyArray<string>
  /** Leaves one of a group out, by their place in `recipients`. */
  onRemoveRecipient?: (index: number) => void
  /** What the variables show, and are filled with. */
  data: VariableData
  /** What a template's variables become in the subject, a plain field. `data` by default. */
  subjectData?: VariableData
  /** What the text is checked against, one per recipient. `data` by default. */
  checks?: ReadonlyArray<VariableData>
  withCcAndBcc?: boolean
  surface: ComposerSurface
  replyTo?: string
  poppedOut?: boolean
  onPopOut?: (next: boolean) => void
  onMinimise?: (closed: boolean) => void
  /** Minimised, when the page around it decides. Otherwise it keeps this itself. */
  closed?: boolean
  roomy?: boolean
  initial?: EmailText
  /** Given together when a form around it keeps the text (Disqualify). */
  value?: EmailText
  onValueChange?: (next: EmailText) => void
  files?: ComposerFiles
  /**
   * Left out inside a form that has its own button: the window then has no
   * title bar, Send, Schedule or bin.
   */
  onSend?: (draft: EmailDraft, fail: (cause: unknown) => void, kept: KeptDraft) => void
  sending?: boolean
  /**
   * In a dialog, as Figma's Event booking mail (12289:175184): the dialog has
   * the title, and "Send mail" and Back take the place of Send and Schedule.
   */
  onBack?: () => void
  /** The button's words beside Back, where sending does something more ("Move & send"). */
  sendLabel?: string
  /** The bin. Told what was written, so it can be brought back; null when nothing was. */
  onDiscard?: (kept: KeptDraft | null) => void
  /** A deleted draft to go on with. */
  kept?: KeptDraft
  /** The signature an email being changed already ends with ('' for none), until another is picked. */
  signatureHtml?: string
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
}

/** A deleted email to one candidate: its files are still on the server. */
interface KeptEmail extends KeptDraft {
  files: ComposerFile[]
}

/** A scheduled email, and what was written, so Undo can stop it and open it again. */
interface ScheduledEmail {
  messageId: string
  kept: KeptEmail
}

interface EmailComposerProps {
  jobId: string
  appId: string
  candidateName: string
  /**
   * Figma's "with CC and Bcc": only when they send from their own mailbox
   * (lib/applications/mailbox.ts). Open HR's own sending has one recipient.
   */
  withCcAndBcc: boolean
  surface: ComposerSurface
  /** Figma's "Reply?": answers this thread. No From and no Subject; the subject is "Re: …". */
  replyTo?: string
  /** Figma's Pop-out state, which the Emails tab places over the thread. */
  poppedOut?: boolean
  onPopOut?: (next: boolean) => void
  /** Told when it's minimised (Figma's Closed) or opened again, so a popped-out one can dock. */
  onMinimise?: (closed: boolean) => void
  /** Minimised (Figma's Closed), which the Emails tab keeps. */
  closed?: boolean
  /** Figma's First time (10670:731162): 32px above the buttons, not 10. */
  roomy?: boolean
  /** A subject and body to start from. */
  initial?: { subject: string; body: string }
  onSent?: (message: string, scheduled?: ScheduledEmail) => void
  /** A scheduled email to change, rather than a new one; it goes when it was going to. */
  editing?: Message
  /** Told the email that took its place. */
  onEdited?: (saved: Message) => void
  /** The bin: the draft is thrown away, unless Undo brings it back as `kept`. No bin without it. */
  onDiscard?: (kept: KeptEmail | null) => void
  /** In a dialog: Back, and the words on the button beside it (ComposerWindow). */
  onBack?: () => void
  sendLabel?: string
  kept?: KeptEmail
  /** Figma's "Template applied · Undo" and "Template saved" (10670:731537, 10670:733050). */
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
}

/** Which menu is open over the composer, and where it was opened from. */
type ComposerMenu =
  | { kind: 'templates'; at: AnchorRect }
  /** `below` opens under a typed `{` or `/`; the toolbar's opens above its button. */
  | { kind: 'variables'; at: AnchorRect; below: boolean; slash?: boolean; replace?: number }
  | { kind: 'fallback'; at: AnchorRect; index: number }
  | { kind: 'schedule'; at: AnchorRect; custom?: boolean }

/** Templates used last, newest first, kept in this browser (not in the API). */
const RECENT_KEY = 'openhr.emailTemplates.recent'

function readRecent(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

function rememberTemplate(id: string): string[] {
  const next = [id, ...readRecent().filter((item) => item !== id)].slice(0, 10)
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // Private windows can refuse storage; the order just isn't kept.
  }
  return next
}

/** Beside its anchor, flipped to the other side when it would leave the window. */
function placeBy(
  at: AnchorRect,
  size: { width: number; height: number },
  side: 'above' | 'below',
  gap: number,
): Placement {
  const below = at.bottom + gap
  const above = at.top - size.height - gap
  const fitsBelow = below + size.height <= window.innerHeight - 8
  const top =
    side === 'below' ? (fitsBelow || above < 8 ? below : above) : above >= 8 ? above : below
  // Too tall for either side (the calendar in a short window): over the button, inside the window.
  const lowest = window.innerHeight - size.height - 8
  return {
    top: Math.max(8, Math.min(top, lowest)),
    left: clampLeft(at.left, size.width),
    // Held by its bottom edge, so searching the templates doesn't lift it off its button.
    above: top === above && above >= 8 && above <= lowest,
  }
}

const WHEN = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

/** The next interview still to come, which the interview variables are filled from. */
function nextInterview(interviews: ReadonlyArray<Interview> | undefined): Interview | undefined {
  const now = Date.now()
  return [...(interviews ?? [])]
    .filter((item) => item.status === 'scheduled' && Date.parse(item.endsAt) >= now)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0]
}

/** Figma's icons for the four starting templates (10262:119428); any other gets the envelope. */
const TEMPLATE_ICONS: Record<string, string> = {
  'interview invite': 'calendar-days-solid',
  'next steps': 'arrow-right-end-on-rectangle-solid',
  disqualification: 'x-mark-solid',
  offer: 'document-check-solid',
}

/** The sign-off the templates end with, which Signature adds where there are no signatures yet. */
const SIGN_OFF = 'Best,\n{{sender_name}}\n{{sender_title}}'

function templateIcon(template: EmailTemplate): string {
  return TEMPLATE_ICONS[template.name.trim().toLowerCase()] ?? 'envelope-solid'
}

/** Saves a file this window still has. */
function download(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // The browser has read it by then; Safari hasn't at once.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** The nearest box that scrolls `element` up and down: the candidate panel. */
function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight)
      return node
  }
  return null
}

/**
 * Not in Figma: while a long message is written, the panel scrolls so the
 * caret stays 8px above the buttons stuck at its foot, rather than under them.
 */
function keepCaretAbove(bar: HTMLElement | null): void {
  const rect = caretBox()
  if (!bar || !rect) return
  const limit = bar.getBoundingClientRect().top - 8
  if (rect.bottom > limit) scrollParent(bar)?.scrollBy({ top: rect.bottom - limit })
}

/** Scrolls a message that scrolls in its own box, so the caret stays in it. */
function keepCaretIn(box: HTMLElement | null): void {
  const rect = caretBox()
  if (!box || !rect) return
  const view = box.getBoundingClientRect()
  if (rect.bottom > view.bottom) box.scrollBy({ top: rect.bottom - view.bottom })
  else if (rect.top < view.top) box.scrollBy({ top: rect.top - view.top })
}

/** Where the caret is on screen, or null when there is none. */
function caretBox(): DOMRect | null {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return null
  const range = selection.getRangeAt(0)
  // jsdom has no layout for ranges.
  if (typeof range.getBoundingClientRect !== 'function') return null
  // A caret at the start of an empty line has no box; its line's element does.
  let rect = range.getBoundingClientRect()
  if (rect.height === 0) {
    const node = range.startContainer
    const element = node instanceof Element ? node : node.parentElement
    if (!element) return null
    rect = element.getBoundingClientRect()
  }
  return rect.height === 0 ? null : rect
}

/**
 * A From / To / Cc / Bcc line: Figma's 30px label, 2px, then a Small Floating
 * Input Search. `tall`: the label stays by the first line of several.
 */
function RecipientRow({
  label,
  tall = false,
  children,
}: {
  label: string
  tall?: boolean
  children: ReactNode
}): ReactElement {
  return (
    <div className={`flex w-full gap-[2px] ${tall ? 'items-start' : 'items-center'}`}>
      <span
        className={`w-[30px] shrink-0 text-body-xs leading-19_2 font-medium text-text-tertiary ${tall ? 'pt-[2px]' : ''}`}
      >
        {label}
      </span>
      {children}
    </div>
  )
}

/**
 * From and To: a chip in Figma's Floating Input Search row. The API sends from
 * the signed-in person to the candidate only, so neither chip can be removed
 * (Figma draws a ×).
 */
function FixedRecipient({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="flex h-[24px] min-w-0 flex-1 items-center gap-[2px] overflow-clip border-b border-transparent px-[4px]">
      {children}
    </div>
  )
}

/** How many of a group's names show before "and 6 more", which shows the rest. */
const NAMES_SHOWN = 20

/**
 * To, for a group. Not in Figma, which has no group email (the user's call,
 * 22 Dec): every name, in a list that scrolls past three lines, each with a ✕
 * to leave them out. The last one can't be: there is always someone to write to.
 */
function GroupRecipients({
  names,
  onRemove,
}: {
  names: ReadonlyArray<string>
  onRemove?: (index: number) => void
}): ReactElement {
  const list = useRef<HTMLDivElement>(null)
  const [all, setAll] = useState(false)
  // Where focus goes next: its button has gone.
  const focusNext = useRef<number | null>(null)
  const shown = all ? names : names.slice(0, NAMES_SHOWN)

  useEffect(() => {
    const index = focusNext.current
    if (index === null) return
    focusNext.current = null
    const buttons = list.current?.querySelectorAll<HTMLElement>('button[aria-label^="Remove "]')
    const next = buttons?.[Math.min(index, buttons.length - 1)] ?? list.current
    next?.focus({ preventScroll: next === list.current })
  }, [names.length, all])

  return (
    <div
      ref={list}
      role="group"
      aria-label="To recipients"
      tabIndex={-1}
      // 82px: three lines and part of a fourth, so it's clear there are more.
      className="flex max-h-[82px] min-h-[24px] min-w-0 flex-1 flex-wrap items-center gap-[4px] overflow-x-clip overflow-y-auto px-[4px] py-[2px] outline-none"
    >
      {shown.map((name, index) => (
        <Chip
          key={index}
          label={name}
          withIcon={false}
          removable={onRemove !== undefined && names.length > 1}
          onRemove={() => {
            focusNext.current = index
            onRemove?.(index)
          }}
        />
      ))}
      {names.length > shown.length ? (
        <TextButton
          size="sm"
          wrapped
          underline="never"
          className="h-[20px]"
          onClick={() => {
            focusNext.current = NAMES_SHOWN
            setAll(true)
          }}
        >
          {`and ${names.length - shown.length} more`}
        </TextButton>
      ) : null}
    </div>
  )
}

/** The candidate's own variables, from their name. */
function nameVariables(name: string): VariableData {
  const names = name.trim().split(/\s+/)
  return {
    first_name: names[0] || undefined,
    last_name: names.length > 1 ? names.slice(1).join(' ') : undefined,
    full_name: name.trim() || undefined,
  }
}

/**
 * On a group's chips, where one message stands for everyone: which part of
 * the name goes there.
 */
const NAME_LABELS: VariableData = {
  first_name: 'First name',
  last_name: 'Last name',
  full_name: 'Full name',
}

/**
 * The variables that are the same for every candidate of a job. The API has no
 * sender job title or phone, privacy link or careers page yet.
 */
function useSharedVariables(jobId: string): VariableData {
  const me = useHiringMe()
  const people = usePeople()
  const job = useJob(jobId)
  const jobTitle = job.data?.title
  const senderName = people.data?.find((person) => person.id === me.data?.user_id)?.name
  const companyName = me.data?.company_name
  return useMemo(
    () => ({ job_title: jobTitle, sender_name: senderName, company_name: companyName }),
    [jobTitle, senderName, companyName],
  )
}

/** Someone a group email goes to. The job's title where they are in different jobs. */
interface GroupMember {
  name: string
  jobTitle?: string
}

/**
 * A group's variables: each one's own, and what stands for all of them in the
 * text and in the subject. A job title only does when it's everyone's.
 */
function groupVariables(
  shared: VariableData,
  people: ReadonlyArray<GroupMember>,
): { own: VariableData[]; common: VariableData; labels: VariableData } {
  const own = people.map(({ name, jobTitle }) => ({
    ...shared,
    ...(jobTitle === undefined ? {} : { job_title: jobTitle }),
    ...nameVariables(name),
  }))
  const title = own[0]?.job_title
  const mixed = own.some((data) => data.job_title !== title)
  const common = { ...shared, job_title: mixed ? undefined : title }
  return {
    own,
    common,
    labels: { ...common, ...NAME_LABELS, ...(mixed ? { job_title: 'Job title' } : {}) },
  }
}

/** What is wrong with the text for anyone it goes to, whatever stops it first. */
function textProblems(text: EmailText, checks: ReadonlyArray<VariableData>): VariableProblem[] {
  return checks
    .flatMap((data) => variableProblems([text.subject, text.body], data))
    .sort((a, b) => Number(b.blocks) - Number(a.blocks))
}

function textBlocked(text: EmailText, checks: ReadonlyArray<VariableData>): boolean {
  return (
    !text.subject.trim() ||
    !text.body.trim() ||
    textProblems(text, checks).some((item) => item.blocks)
  )
}

/**
 * The text with its variables filled for one person. Not in the API yet: the
 * server fills only its own four placeholders, so every variable is filled
 * here, and a left-out one takes its line with it.
 */
function filledEmail(text: EmailText, data: VariableData): MessageBody {
  return {
    subject: fillVariables(text.subject, data).trim(),
    body: fillVariables(text.body, data).trim(),
    template_id: text.templateId,
  }
}

/** An element's width as it changes; null until measured, and kept while hidden. */
function useWidth(ref: RefObject<HTMLElement | null>): number | null {
  const [width, setWidth] = useState<number | null>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const measure = (): void => {
      if (element.offsetWidth > 0) setWidth(element.offsetWidth)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return width
}

/**
 * Figma's Email compose window (10670:731162 in the tab, 10670:730968
 * replying, 10670:731627 popped out), for every email written in the app: to
 * one candidate, to a group, or inside the Disqualify form. Templates fill the
 * subject and body; what sends it fills the variables.
 */
function ComposerWindow({
  jobId,
  recipients,
  onRemoveRecipient,
  data,
  subjectData = data,
  checks = [data],
  withCcAndBcc = false,
  surface,
  replyTo,
  poppedOut = false,
  onPopOut,
  onMinimise,
  closed: closedByPage,
  roomy = false,
  initial,
  value,
  onValueChange,
  files,
  onSend,
  sending = false,
  onBack,
  sendLabel = 'Send mail',
  onDiscard,
  kept,
  signatureHtml,
  onToast,
}: ComposerWindowProps): ReactElement {
  const router = useRouter()
  const templates = useEmailTemplates()
  const templateActions = useEmailTemplateActions()
  const me = useHiringMe()
  const people = usePeople()
  const stageList = useStages(jobId)
  // From: the signed-in person, in their own tint (never grey) when there is no photo.
  const myId = me.data?.user_id ?? ''
  const mine = people.data?.find((person) => person.id === myId)
  const sender = {
    name: mine?.name || 'You',
    colour: mine?.colour ?? colourFor(myId || 'you'),
    avatarUrl: mine?.avatarUrl,
  }
  const subjectField = useContext(EmailSubjectContext)
  /** In an EmailDialog, whose card has the padding (Figma 11311:250457). */
  const inDialog = subjectField !== undefined
  const fileInput = useRef<HTMLInputElement>(null)
  const editor = useRef<MessageEditorHandle>(null)
  const footer = useRef<HTMLDivElement>(null)
  const messageArea = useRef<HTMLDivElement>(null)
  /** In a dialog, the box the message and its signature scroll in. */
  const scroller = useRef<HTMLDivElement>(null)
  const banner = useRef<HTMLDivElement>(null)
  const tools = useRef<HTMLDivElement>(null)
  const templatesButton = useRef<HTMLButtonElement>(null)
  const variablesButton = useRef<HTMLButtonElement>(null)
  const scheduleButton = useRef<HTMLButtonElement>(null)
  const footerWidth = useWidth(footer)

  const replying = replyTo !== undefined
  const group = recipients.length > 1
  const [ownText, setOwnText] = useState<EmailText>(
    () => kept?.text ?? initial ?? { subject: replying ? replySubject(replyTo) : '', body: '' },
  )
  const text = value ?? ownText
  const setText = onValueChange ?? setOwnText
  const { subject, body } = text
  const setBody = (next: string): void => setText({ ...text, body: next })
  const [cc, setCc] = useState<string[]>(kept?.cc ?? [])
  const [bcc, setBcc] = useState<string[]>(kept?.bcc ?? [])
  // Cc and Bcc wait behind one button until they're wanted (Figma 10263:119521,
  // Show Cc/Bcc button). Open from the start when someone is copied in already.
  const [copying, setCopying] = useState<'no' | 'kept' | 'opened'>(
    cc.length > 0 || bcc.length > 0 ? 'kept' : 'no',
  )
  const teammates = (people.data ?? []).filter((person) => person.id !== myId)
  const [sendAt, setSendAt] = useState<SendTime | null>(kept?.sendAt ?? null)
  const [ownClosed, setOwnClosed] = useState(false)
  const closed = closedByPage ?? ownClosed
  const setClosed = (next: boolean) => {
    setOwnClosed(next)
    onMinimise?.(next)
  }
  const [error, setError] = useState('')
  const [menu, setMenu] = useState<ComposerMenu | null>(null)
  const [dialog, setDialog] = useState<'save' | 'all' | 'signatures' | null>(null)
  // Their signature ends every email they send themselves. The Disqualify
  // form's goes out with the decision, which can't carry one yet.
  const signatures = useSignatures()
  const signatureActions = useSignatureActions()
  const [picked, setPicked] = useState(kept?.signature)
  /** The signature as it was changed in this message, which leaves the saved one alone. */
  const [ownWords, setOwnWords] = useState(kept?.signatureWords)
  /** The one a choice stands for. An email being changed keeps the one it has until another is picked. */
  function chosen(choice: string | null | undefined): { id: string; html: string } | null {
    if (choice !== undefined || signatureHtml === undefined) {
      return signatureOf(signatures.data, choice)
    }
    return signatureHtml ? { id: '', html: signatureHtml } : null
  }
  const signature = onSend ? chosen(picked) : null
  const signatureWords = signature ? (ownWords ?? signature.html) : undefined
  // What "Add signature" puts back: the one just removed, or their default.
  const [removed, setRemoved] = useState<string>()
  const leftOut =
    onSend && !signature ? (chosen(removed) ?? signatureOf(signatures.data, undefined)) : null

  // The bin and "Add signature" take each other's place, so focus goes to the new one.
  const signatureSwitched = useRef(false)
  const hasSignature = signature !== null
  useLayoutEffect(() => {
    if (!signatureSwitched.current) return
    signatureSwitched.current = false
    messageArea.current
      ?.querySelector<HTMLElement>('[data-remove-signature], [data-add-signature]')
      ?.focus({ preventScroll: true })
  }, [hasSignature])

  function switchSignature(next: string | null | undefined): void {
    if (next === null) setRemoved(picked ?? undefined)
    setPicked(next)
    signatureSwitched.current = true
  }

  /** Picked in the dialog, or saved there: as it is saved. */
  function pickSignature(next: string | undefined): void {
    setPicked(next)
    setOwnWords(undefined)
  }

  /** Changed in the message, deleted from it (null), or back with an undo. */
  function signatureEdited(html: string | null): void {
    if (html === null) {
      setRemoved(picked ?? undefined)
      setPicked(null)
      setOwnWords(undefined)
      return
    }
    if (!signature) setPicked(removed)
    setOwnWords(html)
  }

  /** The bin, centred on the signature's top right corner, wherever that is now. */
  function placeBin(): void {
    const box = messageArea.current?.querySelector<HTMLElement>('[data-signature]:not([hidden])')
    const bin = messageArea.current?.querySelector<HTMLElement>('[data-remove-signature]')
    if (!box || !bin) return
    bin.style.left = `${box.offsetLeft + box.offsetWidth}px`
    bin.style.top = `${box.offsetTop}px`
  }
  const [saveError, setSaveError] = useState('')
  const [recent, setRecent] = useState<string[]>(() =>
    typeof window === 'undefined' ? [] : readRecent(),
  )

  // A stage kind each, named as this job names it (Figma's Stages list).
  const templateStages: TemplateStage[] = []
  for (const stage of stageList.data ?? []) {
    if (templateStages.some((item) => item.kind === stage.kind)) continue
    templateStages.push({
      kind: stage.kind as StageKind,
      name: stage.kind === 'custom' ? 'Others' : stage.name,
    })
  }

  // Not in Figma (the user's call, 30 Dec): too narrow for the word. A picked
  // time is longer than "Schedule", so it needs the room sooner.
  const templatesAsIcon = footerWidth !== null && footerWidth < (sendAt ? 560 : 440)

  const openTemplates = (event: MouseEvent<HTMLElement>): void =>
    setMenu(
      menu?.kind === 'templates'
        ? null
        : { kind: 'templates', at: toAnchor(event.currentTarget.getBoundingClientRect()) },
    )

  const title = replying ? 'Reply' : 'New mail'
  const attached = files?.attached ?? []
  const problem = textProblems(replying ? { ...text, subject: '' } : text, checks)[0]
  const problemBanner = problem ? (
    <div ref={banner} className="w-full">
      <BannerSmall
        state={problem.blocks ? 'error' : 'rest'}
        outline={false}
        showCloseButton={false}
        withButton={Boolean(problem.action)}
        buttonLabel={problem.action?.label}
        onUndo={() => problem.action && router.push(problem.action.href)}
        className="w-full"
      >
        {problem.message}
      </BannerSmall>
    </div>
  ) : null
  const blocked = !subject.trim() || !body.trim() || Boolean(problem?.blocks)
  const starters = (templates.data ?? []).slice(0, 4)

  function fail(cause: unknown): void {
    setError(
      typeof cause === 'string' ? cause : apiMessage(cause, 'That did not go through. Try again.'),
    )
  }

  /**
   * Figma's Signatures dialog. Where the API has no signatures yet (staging),
   * and in the Disqualify form, it ends the message with the sign-off every
   * template has, your name and job title as variables. Once is enough.
   */
  function addSignature(): void {
    if (onSend && signatures.data) {
      setMenu(null)
      setDialog('signatures')
      return
    }
    if (!body.includes(SIGN_OFF)) {
      const text = body.trimEnd()
      setBody(text ? `${text}\n\n${SIGN_OFF}` : SIGN_OFF)
    }
    editor.current?.focus()
  }

  /** Figma's "Signature saved · Undo" (10670:735001): a new one also ends this email. */
  function signatureSaved(saved: Signature, before: Signature | null): void {
    const pickedBefore = picked
    setDialog(null)
    if (!before) setPicked(saved.id)
    // The one just written, not how it was changed here before.
    setOwnWords(undefined)
    onToast?.({
      kind: 'done',
      message: 'Signature saved',
      onUndo: () => {
        if (before) {
          signatureActions.save.mutate(
            { id: before.id, body: { name: before.name, html: before.html } },
            { onError: fail },
          )
          return
        }
        setPicked(pickedBefore)
        signatureActions.remove.mutate(saved.id, { onError: fail })
      },
    })
  }

  function signatureDeleted(deleted: Signature): void {
    onToast?.({
      kind: 'done',
      message: 'Signature deleted',
      onUndo: () => signatureActions.restore.mutate(deleted.id, { onError: fail }),
    })
  }

  function discard(): void {
    const start = initial ?? { subject: replying ? replySubject(replyTo) : '', body: '' }
    const written =
      subject.trim() !== start.subject.trim() ||
      body.trim() !== start.body.trim() ||
      cc.length > 0 ||
      bcc.length > 0 ||
      attached.length > 0 ||
      ownWords !== undefined
    onDiscard?.(
      written ? { text, cc, bcc, sendAt, signature: picked, signatureWords: ownWords } : null,
    )
  }

  function applyTemplate(template: EmailTemplate): void {
    const before = text
    setMenu(null)
    setDialog(null)
    // A reply keeps its thread's subject. The subject is a plain field, so
    // what is known is filled in and the rest stays to be fixed.
    setText({
      subject: replying ? subject : fillKnownVariables(template.subject, subjectData),
      body: template.body,
      templateId: template.id,
    })
    setRecent(rememberTemplate(template.id))
    editor.current?.focus()
    onToast?.({
      kind: 'done',
      message: 'Template applied',
      onUndo: () => setText(before),
    })
  }

  function closeMenu(): void {
    const inText = menu?.kind === 'fallback' || (menu?.kind === 'variables' && menu.below)
    if (inText) editor.current?.focus()
    editor.current?.clearTrigger()
    setMenu(null)
  }

  function pickVariable(key: string): void {
    if (menu?.kind === 'variables' && menu.replace !== undefined) {
      editor.current?.replaceVariable(menu.replace, key)
    } else {
      editor.current?.insertVariable(key)
    }
    setMenu(null)
  }

  function saveFallback(index: number, fallback: string): void {
    editor.current?.setFallback(index, fallback)
    editor.current?.focus()
    setMenu(null)
  }

  function removeVariable(index: number): void {
    editor.current?.removeVariable(index)
    editor.current?.focus()
    setMenu(null)
  }

  // The variable whose fallback is open.
  const fallbackToken = menu?.kind === 'fallback' ? variableTokens(body)[menu.index] : undefined

  function saveTemplate(values: SaveTemplateValues): void {
    setSaveError('')
    templateActions.save.mutate(
      { id: null, body: { ...values, subject: subject.trim(), body } },
      {
        onSuccess: (saved) => {
          setDialog(null)
          setRecent(rememberTemplate(saved.id))
          onToast?.({ kind: 'done', message: 'Template saved' })
        },
        onError: (cause) =>
          setSaveError(apiMessage(cause, 'The template was not saved. Try again.')),
      },
    )
  }

  function chooseFiles(chosen: ReadonlyArray<File>): void {
    if (!files) return
    setError('')
    let count = attached.length
    for (const file of chosen) {
      if (file.size > ATTACHMENT_MAX_BYTES) {
        setError(`${file.name} is over ${formatFileSize(ATTACHMENT_MAX_BYTES)}.`)
      } else if (count >= MAX_ATTACHMENTS_PER_MESSAGE) {
        setError(`Attach at most ${MAX_ATTACHMENTS_PER_MESSAGE} files to one email.`)
        return
      } else {
        count += 1
        files.onAdd(file, fail)
      }
    }
  }

  function submit(): void {
    if (attached.some((file) => file.upload?.onRetry)) {
      setError('Retry or remove the file that didn’t upload.')
      return
    }
    // It may have sat here past the time picked for it.
    const late = sendAt && sendTimeProblem(sendAt.at)
    if (late) {
      // In a dialog the time can't be changed.
      setError(onBack ? 'It’s about to go, so it can’t be changed now.' : late)
      return
    }
    setError('')
    onSend?.(
      {
        ...text,
        cc,
        bcc,
        sendAt: sendAt ?? undefined,
        signatureHtml: signatureWords,
      },
      fail,
      { text, cc, bcc, sendAt, signature: picked, signatureWords: ownWords },
    )
  }

  // Figma: bg/light with a 0.5px border/Transparent/medium inside stroke on a
  // card, general shadow/x-small in the thread and /small over it; Closed is
  // bg/primary with 20px under the header.
  const box = closed
    ? 'bg-bg-primary pb-[20px] shadow-slots-small outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium'
    : poppedOut
      ? 'bg-bg-light shadow-slots-small outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium'
      : surface === 'card'
        ? 'bg-bg-light shadow-slots-xsmall outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium'
        : ''

  // In a dialog the banner takes any room it needs from the message, so the
  // dialog stays the same height when it comes and goes: none beside the tools,
  // unless it wraps over them on a phone, and its height and 6px gap over Send.
  useLayoutEffect(() => {
    if (!inDialog) return
    const taken = !banner.current
      ? 0
      : onSend
        ? banner.current.offsetHeight + 6
        : (tools.current?.parentElement?.offsetHeight ?? 0) - (tools.current?.offsetHeight ?? 0)
    messageArea.current?.style.setProperty('--banner', `${taken}px`)
    showMore()
  })

  // The signature's room (and the 12px over it) is added to the message's, so
  // the height is the same empty and written in.
  useLayoutEffect(() => {
    const height = messageArea.current?.querySelector<HTMLElement>(
      '[data-signature]:not([hidden])',
    )?.offsetHeight
    messageArea.current?.style.setProperty('--signature', height ? `${height + 12}px` : '0px')
    placeBin()
    if (inDialog) showMore()
  })

  /** Shows the fade while there is more of the message below. */
  function showMore(): void {
    const area = messageArea.current
    const box = scroller.current
    if (!area || !box) return
    const more = box.scrollTop + box.clientHeight < box.scrollHeight - 1
    area.toggleAttribute('data-more', more)
  }

  function keepCaretInView(): void {
    if (inDialog) keepCaretIn(scroller.current)
    else keepCaretAbove(footer.current)
  }

  return (
    <section
      aria-label={title}
      // Figma's Closed (both Reply? variants): only the top corners round, as it
      // sits on the bottom edge.
      // In a dialog the card's own padding is enough (Figma 11311:250516).
      className={`flex w-full flex-col gap-[12px] ${inDialog ? '' : 'pt-[10px]'} ${onBack || (surface === 'plain' && !onSend) ? '' : 'px-[6px]'} ${closed ? 'rounded-t-lg-10' : `rounded-lg-10 ${inDialog ? '' : 'pb-[10px]'}`} ${box}`}
    >
      {onSend && !onBack ? (
        <div className="flex w-full items-center justify-between pr-[4px] pl-[10px]">
          <h3 className="min-w-0 flex-1 truncate text-body-s leading-19_5 font-medium text-text-primary">
            {/* Figma's Closed reply names the thread ("Re: Follow up mail"). */}
            {closed && replying ? `Re: ${replyTo || '(No subject)'}` : title}
          </h3>
          {closed ? (
            // Figma's Closed state: open it again, or close the draft.
            <div className="flex items-start gap-[2px]">
              <IconButton
                variant="tertiary"
                size="sm"
                aria-label={`Open ${title.toLowerCase()}`}
                tooltip="Open"
                aria-expanded={false}
                onClick={() => setClosed(false)}
                icon={<DashboardIcon name="zoom-outline" size={14} />}
              />
              <IconButton
                variant="tertiary"
                size="sm"
                aria-label={`Close ${title.toLowerCase()}`}
                tooltip="Close"
                onClick={discard}
                icon={<DashboardIcon name="x-mark-solid" size={14} />}
              />
            </div>
          ) : (
            <div className="flex items-start gap-[2px]">
              {onPopOut ? (
                <IconButton
                  variant="tertiary"
                  size="sm"
                  aria-label={poppedOut ? 'Put back in the tab' : 'Pop out'}
                  tooltip={poppedOut ? 'Put back' : 'Pop out'}
                  onClick={() => onPopOut(!poppedOut)}
                  icon={
                    <DashboardIcon
                      name={poppedOut ? 'zoom-outline' : 'pop-out-outline'}
                      size={14}
                    />
                  }
                />
              ) : null}
              <IconButton
                variant="tertiary"
                size="sm"
                aria-label="Minimise"
                tooltip="Minimise"
                aria-expanded
                onClick={() => setClosed(true)}
                icon={<DashboardIcon name="dash-solid" size={14} />}
              />
            </div>
          )}
        </div>
      ) : null}

      {/* Closed keeps the draft: it is hidden, not thrown away. */}
      <div hidden={closed} className="flex w-full flex-col gap-[20px] py-[10px]">
        <div className="flex w-full flex-col gap-[8px]">
          <div className="flex w-full flex-col gap-[6px] px-[10px]">
            {replying ? null : (
              <RecipientRow label="From">
                <FixedRecipient>
                  <Chip label={sender.name} icon={<PersonAvatar person={sender} size={14} />} />
                </FixedRecipient>
              </RecipientRow>
            )}
            <RecipientRow label="To" tall={onRemoveRecipient !== undefined || group}>
              {onRemoveRecipient || group ? (
                <GroupRecipients
                  names={recipients}
                  onRemove={sending ? undefined : onRemoveRecipient}
                />
              ) : (
                <FixedRecipient>
                  <Chip label={recipients[0] ?? ''} withIcon={false} />
                </FixedRecipient>
              )}
              {withCcAndBcc && copying === 'no' ? (
                <TextButton
                  size="md"
                  wrapped
                  underline="never"
                  className="shrink-0"
                  aria-label="Add Cc or Bcc"
                  onClick={() => setCopying('opened')}
                >
                  Cc/Bcc
                </TextButton>
              ) : null}
            </RecipientRow>
            {group ? (
              // Not in Figma, which has no group email (the user's call, 22 Dec).
              <p className="pl-[36px] text-body-xs leading-19_2 text-text-light">
                Each candidate gets their own email and won’t see the others.
              </p>
            ) : null}
            {withCcAndBcc && copying !== 'no' ? (
              <>
                <RecipientRow label="Cc">
                  <AddressField
                    label="Cc"
                    addresses={cc}
                    people={teammates}
                    taken={[...cc, ...bcc]}
                    autoFocus={copying === 'opened'}
                    onChange={setCc}
                  />
                </RecipientRow>
                <RecipientRow label="Bcc">
                  <AddressField
                    label="Bcc"
                    addresses={bcc}
                    people={teammates}
                    taken={[...cc, ...bcc]}
                    onChange={setBcc}
                  />
                </RecipientRow>
              </>
            ) : null}
          </div>
          {replying ? null : (
            <FloatingInputSearch
              ref={subjectField}
              prefixIcon={false}
              aria-label="Subject"
              // Figma: "Subject…" in the empty field, and the label written in
              // once there is one: "Subject: Interview Invitation".
              placeholder="Subject…"
              chips={
                subject ? (
                  <span className="mr-[2px] text-body-m leading-21 whitespace-nowrap text-text-primary">
                    Subject:
                  </span>
                ) : undefined
              }
              value={subject}
              onChange={(event) => setText({ ...text, subject: event.target.value })}
            />
          )}
        </div>

        <div
          ref={messageArea}
          // In a dialog the text starts 16px under the subject's line (Figma's
          // Quick email, 10552:574062) and scrolls right up to it.
          className={`group/message relative w-full px-[10px] pb-[12px] ${inDialog ? '-mt-[20px]' : 'pt-[12px]'}`}
          // Scrolling doesn't bubble, so it is caught on the way down.
          onScrollCapture={inDialog ? showMore : undefined}
          onInput={() => requestAnimationFrame(keepCaretInView)}
          onKeyUp={keepCaretInView}
          // A picture in it may have come in since, or the window changed width.
          onPointerOver={placeBin}
          onFocus={placeBin}
        >
          {/* 200px tall at first (Figma), counting the 12px above and below.
              Not in Figma, which stops it at 270 and scrolls inside: it grows
              with the text and the panel scrolls, as Notion and Gmail do, so
              there's no scroll box inside the scrolling panel. In a dialog it
              keeps the room Figma gives it, plus its signature's (80px at
              most), and scrolls (the user's calls, 30 Dec). That box is as
              wide as the composer, so nothing of the signature is cut off. */}
          <div className={inDialog ? 'relative -mx-[10px]' : 'contents'}>
            <div
              ref={scroller}
              data-rest=""
              // The empty room in the box is the message too: a click there
              // writes on after the last words. Not one on the scrollbar.
              onMouseDown={(event) => {
                const { clientWidth } = event.currentTarget
                if (!(event.target instanceof HTMLElement)) return
                if (event.target.dataset.rest === undefined) return
                if (clientWidth > 0 && event.nativeEvent.offsetX >= clientWidth) return
                event.preventDefault()
                editor.current?.focusEnd()
              }}
              className={
                inDialog
                  ? 'relative flex h-[calc(208px+min(var(--signature,0px),80px)-var(--banner,0px))] cursor-text flex-col overflow-y-auto px-[10px]'
                  : 'flex min-h-[calc(176px+var(--signature,0px))] cursor-text flex-col'
              }
            >
              <div
                data-rest=""
                className={`relative grid shrink-0 grid-cols-[minmax(0,1fr)] ${inDialog ? 'pt-[16px]' : ''} ${body !== '' && !signature && !leftOut ? 'grow' : ''}`}
              >
                <MessageEditor
                  ref={editor}
                  aria-label="Message"
                  value={body}
                  onChange={setBody}
                  data={data}
                  onTrigger={(trigger, measure) => {
                    // Any scroll first, so the menu opens where the caret ends up.
                    keepCaretInView()
                    setMenu({
                      kind: 'variables',
                      at: measure(),
                      below: true,
                      slash: trigger === '/',
                    })
                  }}
                  onVariable={(index, at) => setMenu({ kind: 'fallback', at, index })}
                  signature={signatureWords}
                  onSignature={signatureEdited}
                  className="col-start-1 row-start-1 block w-full text-body-s leading-19_5 text-text-primary"
                />
                {body === '' ? (
                  // Figma's empty message: a hint, and the first templates to start from.
                  <p
                    aria-hidden="true"
                    className="pointer-events-none col-start-1 row-start-1 mb-[-0.5px] self-start flex flex-wrap items-center gap-[3px] text-body-s leading-19_5 font-medium whitespace-nowrap text-text-light"
                  >
                    Write a message, or type
                    <span className="inline-flex h-[20px] items-center rounded-sm-7 bg-bg-transparent-light px-[3px]">
                      <span className="inline-flex size-[14px] items-center justify-center">
                        <DashboardIcon name="slash-solid" size={12} />
                      </span>
                    </span>
                    for templates and variables
                  </p>
                ) : null}
                {signature ? (
                  // Figma 13162:128242: the signature is in the message, a line
                  // under its last words. On hover, a delete button centred on its
                  // top right corner, whatever its size, takes it out of this email.
                  <IconButton
                    data-remove-signature=""
                    variant="secondary"
                    size="sm"
                    aria-label="Remove signature"
                    tooltip="Remove"
                    onClick={() => switchSignature(null)}
                    icon={<DashboardIcon name="trash-solid" size={14} />}
                    className="absolute! -translate-x-1/2 -translate-y-1/2 pointer-fine:opacity-0 pointer-fine:group-has-[[data-signature]:hover]/message:opacity-100 pointer-fine:hover:opacity-100 pointer-fine:focus-visible:opacity-100"
                  />
                ) : null}
              </div>
              {leftOut ? (
                // Figma 13162:128393: "Add signature" where it was, which puts it
                // back. Its room is kept meanwhile, so nothing around it moves.
                <div
                  data-signature=""
                  className="relative -mx-[8px] mt-[12px] w-fit max-w-[calc(100%+6px)] shrink-0 p-[8px]"
                >
                  <SignatureView html={ownWords ?? leftOut.html} className="invisible" />
                  <TextButton
                    data-add-signature=""
                    size="md"
                    wrapped
                    underline="never"
                    iconLeft={<DashboardIcon name="plus-outline" size={11} />}
                    // Whole even over a narrow signature.
                    className="absolute top-[8px] left-[2px] w-max max-w-none! whitespace-nowrap"
                    onClick={() => switchSignature(leftOut.id || undefined)}
                  >
                    Add signature
                  </TextButton>
                </div>
              ) : null}
              {body === '' && starters.length > 0 ? (
                <ul
                  aria-label="Start from a template"
                  // One under the other everywhere, as Figma's 10263:119521.
                  className="flex w-fit max-w-full shrink-0 flex-col items-start gap-y-[8px] pt-[16px] pb-[12px]"
                >
                  {starters.map((template) => (
                    // flex: a plain li's line box made each row 24px, not the chip's 20.
                    <li key={template.id} className="flex min-w-0">
                      <Chip
                        label={template.name}
                        // Figma: 12px icons in text/Tertiary, lighter than the name.
                        icon={
                          <span className="inline-flex text-text-tertiary">
                            <DashboardIcon name={templateIcon(template)} size={12} />
                          </span>
                        }
                        onClick={() => applyTemplate(template)}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            {inDialog ? (
              // Not in Figma here: its scrolling list's fade and chevron, so a
              // long message doesn't look finished where the box ends. The fade
              // stops 0.5px inside a list's border; with none here, 1px more covers
              // the text to its edge.
              <div className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-120 ease-out [--fade-surface:var(--color-bg-secondary)] group-data-more/message:opacity-100">
                <ScrollFade edge="bottom" hidden={false} />
              </div>
            ) : null}
          </div>
          {attached.length > 0 ? (
            // Figma 10670:733203 (on its way, 152px) and 10670:733330 (there),
            // 14px under the text. Not in Figma: ✕ beside Download, so a wrong
            // file can be taken off again.
            <ul
              className="mt-[14px] flex flex-wrap items-center gap-[4px] py-[6px] pr-[16px] pl-[2px]"
              aria-label="Attachments"
            >
              {attached.map((item) => {
                const { file, upload } = item
                return (
                  <li key={item.id} className={upload ? 'w-[152px]' : 'max-w-full'}>
                    <FileUploadedItem
                      fileName={item.filename}
                      fileType={attachmentFormat(item)}
                      state={upload ? (upload.onRetry ? 'error' : 'loading') : 'completed'}
                      wrapped={!upload}
                      progress={upload?.progress}
                      onRetry={
                        upload?.onRetry &&
                        (() => {
                          setError('')
                          upload.onRetry?.()
                        })
                      }
                      onDownload={file ? () => download(file) : undefined}
                      onRemove={() => {
                        setError('')
                        files?.onRemove(item.id, fail)
                      }}
                    />
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="px-[10px] text-body-s text-text-error">
            {error}
          </p>
        ) : null}

        {/* Not in Figma: the banner and buttons stay at the foot of the panel
            while a long message scrolls under them, so Send is always in
            reach. The composer's own background hides what passes behind. */}
        <div
          ref={footer}
          className={`sticky bottom-0 z-[1] -mb-[10px] flex w-full flex-col gap-[6px] pb-[10px] ${surface === 'card' || poppedOut ? 'bg-bg-light' : 'bg-bg-secondary'}`}
        >
          {/* Figma's Banner/small over the buttons (10670:731847): the first
            variable that needs fixing, red when it stops the email. */}
          {onSend && problemBanner ? <div className="px-[10px]">{problemBanner}</div> : null}

          {/* Figma's frames put 32, 20 or (replying) 10px above the buttons;
            10 for all, to keep them close to the message (the user's call, 21 Dec),
            except a new email in the tab, which matches Figma's 32, and a
            dialog's, which has only the 20px gap (30 Dec).
            When the two groups don't fit on a line, the tools go above Send,
            from the left (not in Figma, the user's call, 30 Dec). */}
          <div
            className={`flex w-full items-center gap-[10px] px-[10px] ${onSend ? 'flex-wrap-reverse justify-between' : 'flex-wrap justify-end'} ${inDialog ? '' : 'pb-[2px]'} ${problem || inDialog ? 'pt-0' : roomy ? 'pt-[32px]' : 'pt-[10px]'}`}
          >
            {onSend ? (
              <div className="flex items-center gap-[10px]">
                <Button
                  variant="primary"
                  accent="blue"
                  size="sm"
                  disabled={blocked || files?.uploading}
                  loading={sending}
                  onClick={submit}
                >
                  {onBack
                    ? sendLabel
                    : group
                      ? `${sendAt ? 'Schedule' : 'Send'} ${recipients.length} emails`
                      : sendAt
                        ? 'Send later'
                        : 'Send'}
                </Button>
                {onBack ? (
                  <Button variant="secondary" size="sm" disabled={sending} onClick={onBack}>
                    Back
                  </Button>
                ) : (
                  // Figma's Schedule button. Not in Figma: the menu it opens, and
                  // the time picked, which takes the button's words.
                  <Button
                    ref={scheduleButton}
                    variant="secondary"
                    size="sm"
                    disabled={sending}
                    aria-haspopup="listbox"
                    aria-expanded={menu?.kind === 'schedule'}
                    aria-label={sendAt ? `Change send time: ${sendTimeLabel(sendAt)}` : undefined}
                    iconSuffix={<DashboardIcon name="chev-down-solid" size={14} />}
                    onClick={(event) =>
                      setMenu(
                        menu?.kind === 'schedule'
                          ? null
                          : {
                              kind: 'schedule',
                              at: toAnchor(event.currentTarget.getBoundingClientRect()),
                            },
                      )
                    }
                  >
                    {sendAt ? sendTimeLabel(sendAt) : 'Schedule'}
                  </Button>
                )}
              </div>
            ) : null}
            {/* Not in Figma (the user's call, 30 Dec): with no Send button the
                banner takes that place, which leaves the message its room. Too
                narrow for both, it goes over the tools. */}
            {!onSend && problemBanner ? (
              <div className="min-w-0 flex-[1_1_240px]">{problemBanner}</div>
            ) : null}
            <div ref={tools} className="flex min-w-0 items-center">
              {templatesAsIcon ? (
                <IconButton
                  ref={templatesButton}
                  variant="tertiary"
                  size="md"
                  aria-label="Templates"
                  tooltip="Templates"
                  aria-haspopup="listbox"
                  aria-expanded={menu?.kind === 'templates'}
                  onClick={openTemplates}
                  icon={<DashboardIcon name="rectangle-stack-solid" size={14} />}
                />
              ) : (
                <TextButton
                  ref={templatesButton}
                  size="md"
                  wrapped
                  underline="never"
                  aria-haspopup="listbox"
                  aria-expanded={menu?.kind === 'templates'}
                  iconLeft={<DashboardIcon name="rectangle-stack-solid" size={11} />}
                  iconLeftSize={11}
                  onClick={openTemplates}
                >
                  Templates
                </TextButton>
              )}
              <IconButton
                ref={variablesButton}
                variant="tertiary"
                size="md"
                aria-label="Variables"
                tooltip="Variables"
                aria-haspopup="listbox"
                aria-expanded={menu?.kind === 'variables' && !menu.below}
                onClick={(event) =>
                  setMenu(
                    menu?.kind === 'variables' && !menu.below
                      ? null
                      : {
                          kind: 'variables',
                          at: toAnchor(event.currentTarget.getBoundingClientRect()),
                          below: false,
                        },
                  )
                }
                icon={<DashboardIcon name="bracket-outline" size={14} />}
              />
              {files ? (
                <IconButton
                  variant="tertiary"
                  size="md"
                  aria-label="Attachment"
                  tooltip="Attachment"
                  onClick={() => fileInput.current?.click()}
                  icon={<DashboardIcon name="paper-clip-solid" size={14} />}
                />
              ) : null}
              <IconButton
                variant="tertiary"
                size="md"
                aria-label="Signature"
                tooltip="Signature"
                onClick={addSignature}
                icon={<DashboardIcon name="pencil-solid" size={14} />}
              />
              {onDiscard ? (
                <>
                  <div className="flex h-[32px] py-[10px]">
                    <Divider orientation="vertical" padded />
                  </div>
                  <IconButton
                    variant="tertiary"
                    size="md"
                    aria-label="Delete draft"
                    tooltip="Delete"
                    disabled={sending}
                    onClick={discard}
                    icon={<DashboardIcon name="trash-solid" size={14} />}
                  />
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {menu ? (
        <Floating
          anchor={menu.at}
          focusFirstItem={menu.kind === 'schedule'}
          inside={[templatesButton, variablesButton, scheduleButton]}
          returnFocus={menu.kind === 'schedule' ? () => scheduleButton.current : undefined}
          onClose={closeMenu}
          place={(size) =>
            placeBy(
              menu.at,
              size,
              menu.kind === 'templates' ||
                menu.kind === 'schedule' ||
                (menu.kind === 'variables' && !menu.below)
                ? 'above'
                : 'below',
              menu.kind === 'fallback' ? 6 : 4,
            )
          }
        >
          {menu.kind === 'templates' ? (
            <TemplatesMenu
              templates={templates.data ?? []}
              recent={recent}
              onPick={applyTemplate}
              onSeeAll={() => {
                setMenu(null)
                setDialog('all')
              }}
              onSaveAs={
                subject.trim() || body.trim()
                  ? () => {
                      setMenu(null)
                      setSaveError('')
                      setDialog('save')
                    }
                  : undefined
              }
            />
          ) : menu.kind === 'schedule' ? (
            <ScheduleMenu
              value={sendAt}
              custom={menu.custom ?? false}
              onCustom={(custom) => setMenu({ ...menu, custom })}
              onPick={(next) => {
                setMenu(null)
                setError('')
                setSendAt(next)
              }}
            />
          ) : menu.kind === 'variables' ? (
            <VariablesMenu
              onPick={pickVariable}
              templates={menu.slash ? (templates.data ?? []) : undefined}
              onTemplate={applyTemplate}
            />
          ) : fallbackToken ? (
            <FallbackPopover
              key={`${menu.index}-${fallbackToken.key}`}
              variableKey={fallbackToken.key}
              initial={fallbackToken.fallback}
              onSave={(fallback) => saveFallback(menu.index, fallback)}
              onRemove={() => removeVariable(menu.index)}
              onChangeVariable={() =>
                setMenu({ kind: 'variables', at: menu.at, below: true, replace: menu.index })
              }
            />
          ) : null}
        </Floating>
      ) : null}

      {dialog === 'all' ? (
        <AllTemplatesDialog
          templates={templates.data ?? []}
          stages={templateStages}
          onUse={applyTemplate}
          onClose={() => setDialog(null)}
        />
      ) : dialog === 'save' ? (
        <SaveTemplateDialog
          stages={templateStages}
          saving={templateActions.save.isPending}
          error={saveError}
          onSave={saveTemplate}
          onClose={() => setDialog(null)}
        />
      ) : dialog === 'signatures' && signatures.data ? (
        <SignaturesDialog
          signatures={signatures.data}
          usedId={signature?.id ?? null}
          actions={signatureActions}
          onUse={(id) => {
            pickSignature(id)
            setDialog(null)
          }}
          onSaved={signatureSaved}
          onDeleted={signatureDeleted}
          onClose={() => setDialog(null)}
        />
      ) : null}

      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        accept={ATTACHMENT_ACCEPT}
        onChange={(event) => {
          chooseFiles([...(event.target.files ?? [])])
          event.target.value = ''
        }}
      />
    </section>
  )
}

/** Writes to one candidate inside the Emails tab: the server knows who, so it is shown and never sent. */
function EmailComposer({
  jobId,
  appId,
  candidateName,
  withCcAndBcc,
  onSent,
  editing,
  onEdited,
  onDiscard,
  kept: deleted,
  ...window
}: EmailComposerProps): ReactElement {
  const shared = useSharedVariables(jobId)
  const people = usePeople()
  const interviews = useApplicationInterviews(jobId, appId)
  const send = useSendApplicationEmail(jobId, appId)
  const edit = useEditScheduledEmail(jobId, appId)
  const kept: KeptEmail | undefined = editing
    ? {
        text: {
          subject: editing.subject,
          body: editing.body,
          templateId: editing.templateId || undefined,
        },
        cc: editing.cc,
        bcc: editing.bcc,
        sendAt: { at: editing.scheduledAt, zone: browserZone() },
        signature: undefined,
        files: [],
      }
    : deleted
  const upload = useUploadAttachment(jobId, appId)
  const removeFile = useDeleteAttachment(jobId, appId)
  const [attached, setAttached] = useState<ComposerFile[]>(kept?.files ?? [])
  const stops = useRef(new Map<string, AbortController>())
  const nextFile = useRef(0)

  function uploadFile(id: string, file: File, fail: (cause: unknown) => void): void {
    const stop = new AbortController()
    stops.current.set(id, stop)
    const show = (next: ComposerFile): void =>
      setAttached((current) => current.map((item) => (item.id === id ? next : item)))
    const item = { id, filename: file.name, contentType: file.type, file }
    let progress = 0
    show({ ...item, upload: { progress } })
    upload
      .mutateAsync({
        file,
        signal: stop.signal,
        onUploadProgress: (percent) => {
          progress = percent
          show({ ...item, upload: { progress } })
        },
      })
      .then(
        (saved) => {
          // Removed as it landed: it isn't wanted on the server either.
          if (stop.signal.aborted) removeFile.mutate(saved.id)
          else show({ ...item, ...saved })
        },
        (cause: unknown) => {
          if (stop.signal.aborted) return
          show({ ...item, upload: { progress, onRetry: () => uploadFile(id, file, fail) } })
          fail(cause)
        },
      )
      .finally(() => stops.current.delete(id))
  }

  function discard(draft: KeptDraft | null): void {
    for (const stop of stops.current.values()) stop.abort()
    onDiscard?.(draft && { ...draft, files: attached.filter((file) => !file.upload) })
  }

  // What the variables are filled with (lib/applications/email-variables.ts).
  const interview = nextInterview(interviews.data)
  const interviewer = people.data?.find((person) => person.id === interview?.interviewerIds[0])
  const data: VariableData = useMemo(
    () => ({
      ...shared,
      ...nameVariables(candidateName),
      interview_date: interview ? WHEN.format(new Date(interview.startsAt)) : undefined,
      duration: interview?.durationMinutes ? `${interview.durationMinutes} minutes` : undefined,
      meeting_link: interview?.kind === 'video' ? interview.location || undefined : undefined,
      interviewer_name: interviewer?.name,
    }),
    [shared, candidateName, interview, interviewer?.name],
  )

  return (
    <ComposerWindow
      {...window}
      jobId={jobId}
      recipients={[candidateName]}
      data={data}
      withCcAndBcc={withCcAndBcc}
      files={{
        attached,
        uploading: attached.some((file) => file.upload && !file.upload.onRetry),
        onAdd: (file, fail) => {
          nextFile.current += 1
          const id = `upload-${nextFile.current}`
          setAttached((current) => [
            ...current,
            { id, filename: file.name, contentType: file.type, file, upload: { progress: 0 } },
          ])
          uploadFile(id, file, fail)
        },
        onRemove: (id, fail) => {
          const item = attached.find((file) => file.id === id)
          setAttached((current) => current.filter((file) => file.id !== id))
          if (item?.upload) stops.current.get(id)?.abort()
          else removeFile.mutate(id, { onError: fail })
        },
      }}
      kept={kept}
      onDiscard={onDiscard && discard}
      signatureHtml={editing?.signatureHtml}
      sending={send.isPending || edit.isPending}
      onSend={(draft, fail, written) => {
        const body: MessageBody = {
          ...filledEmail(draft, data),
          schedule_at: draft.sendAt?.at,
          signature_html: draft.signatureHtml,
          cc: withCcAndBcc && draft.cc.length ? draft.cc : undefined,
          bcc: withCcAndBcc && draft.bcc.length ? draft.bcc : undefined,
          attachment_ids: attached.length ? attached.map((file) => file.id) : undefined,
        }
        if (editing) {
          // Nothing changed: the email stays, with its files.
          if (JSON.stringify(body) === JSON.stringify(bodyOf(editing))) return window.onBack?.()
          edit.mutate(
            { id: editing.id, body },
            {
              onSuccess: (saved) => onEdited?.(saved),
              // The API's refusals are put into words; ours already are.
              onError: (cause) => fail(isApiError(cause) ? cause : cause.message),
            },
          )
          return
        }
        send.mutate(body, {
          onSuccess: (sent) =>
            draft.sendAt
              ? onSent?.(`Email to ${candidateName} scheduled for ${sendTimeLabel(draft.sendAt)}`, {
                  messageId: sent.id,
                  kept: { ...written, files: attached },
                })
              : onSent?.(`Email to ${candidateName} is on its way`),
          onError: fail,
        })
      }}
    />
  )
}

export {
  ComposerWindow,
  EmailComposer,
  RecipientRow,
  filledEmail,
  groupVariables,
  nameVariables,
  templateIcon,
  textBlocked,
  textProblems,
  useSharedVariables,
}
export type {
  ComposerFile,
  ComposerSurface,
  EmailComposerProps,
  EmailDraft,
  EmailText,
  KeptDraft,
  KeptEmail,
  ScheduledEmail,
}
