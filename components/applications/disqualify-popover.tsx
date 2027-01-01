'use client'

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'

import { NoteField } from '@/components/applications/disqualify-dialog'
import {
  ComposerWindow,
  filledEmail,
  nameVariables,
  textBlocked,
  useSharedVariables,
  type EmailText,
} from '@/components/applications/email-composer'
import { EmailDialog } from '@/components/applications/email-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  Button,
  Calendar,
  Checkbox,
  Divider,
  InputSelection,
  ListItemDefault,
  ListItemSelected,
  Modal,
  ModalActions,
  TextButton,
} from '@/components/ui'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { FLOATING_PANEL } from '@/components/ui/floating-input/floating-input.figma'
import { timeOptions } from '@/components/ui/input/time-input'
import { TIME_LIST } from '@/components/ui/input/time-input.figma'
import { SegmentedControl } from '@/components/ui/segmented-control/segmented-control'
import { MENU_ENTER, MENU_KEY_INSTANT } from '@/components/ui/shared/menu-motion'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import {
  DISQUALIFY_REASON_GROUPS,
  recentReasons,
  rememberReason,
} from '@/lib/applications/disqualify-reasons'
import { fillKnownVariables } from '@/lib/applications/email-variables'
import { reasonNeedsNote, type DisqualifyReason } from '@/lib/applications/pipeline'
import { disqualifyNote } from '@/lib/applications/stages'
import { useEmailTemplates } from '@/lib/queries'

import type { DisqualifyDecision } from '@/components/applications/disqualify-dialog'
import type { EmailTemplate } from '@/lib/applications/communications'

interface DisqualifyPopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  disabled: boolean
  jobId: string
  /** The candidate's name, for the email's variables. */
  candidateName: string
  reasons: ReadonlyArray<DisqualifyReason>
  pending: boolean
  onConfirm: (decision: DisqualifyDecision) => void
}

/**
 * The panel's Disqualify menu (Figma: How the disqualification flow works,
 * 11311:254263): first the reasons, then the reason, Send email with its
 * template and when it goes, "Preview and edit email", an optional note and
 * the blue Disqualify. Its fields reset each time it opens, because they are
 * only mounted while it is open.
 */
function DisqualifyPopover({
  open,
  onOpenChange,
  disabled,
  ...form
}: DisqualifyPopoverProps): ReactElement {
  const wrapper = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  // Opened with D, focus is elsewhere: from the button, Tab goes into the form.
  useEffect(() => {
    if (open) trigger.current?.focus({ preventScroll: true })
  }, [open])

  // A press outside the popover or Escape closes it.
  useDismiss(open, {
    inside: [wrapper],
    onDismiss: () => onOpenChange(false),
    returnFocus: () => trigger.current,
  })

  return (
    // On a phone the form hangs from the panel's row of buttons, not from this one.
    <div ref={wrapper} className="relative flex max-[640px]:static">
      <Button
        ref={trigger}
        variant="secondary"
        accent="red"
        size="sm"
        className="max-[640px]:w-full"
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        // Points up while it's open (11311:250684).
        iconSuffix={
          <DashboardIcon name={open ? 'chevron-up-solid' : 'chevron-down-solid'} size={14} />
        }
        onClick={() => onOpenChange(!open)}
      >
        Disqualify
      </Button>
      {open ? <DisqualifyForm {...form} /> : null}
    </div>
  )
}

type SendWhen = 'now' | 'tomorrow' | 'custom'

const SEND_OPTIONS: ReadonlyArray<{ key: SendWhen; label: string }> = [
  { key: 'now', label: 'Now' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'custom', label: 'Custom' },
]

/** Not in Figma: what time a scheduled email goes until they pick one. */
const DEFAULT_TIME = 9 * 60

/** Every half hour of the day, in minutes after midnight (Figma's list). */
const TIMES = timeOptions(30).map(
  (time) => ((Number(time.hour) % 12) + (time.period === 'PM' ? 12 : 0)) * 60 + Number(time.minute),
)

function isoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function dayAfter(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
}

function atTime(iso: string, minutes: number): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year!, month! - 1, day!, Math.floor(minutes / 60), minutes % 60)
}

/** Figma's chips: "9:00am". */
function chipTime(minutes: number): string {
  const hour = Math.floor(minutes / 60)
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')}${hour < 12 ? 'am' : 'pm'}`
}

/** Figma's list: "09:00 AM". */
function listTime(minutes: number): string {
  const hour = Math.floor(minutes / 60)
  return `${String(hour % 12 || 12).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

const WEEKDAY_LONG = new Intl.DateTimeFormat('en-GB', { weekday: 'long' })
const WEEKDAY_SHORT = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })
const MONTH_SHORT = new Intl.DateTimeFormat('en-GB', { month: 'short' })

/** Figma's Tomorrow: "Friday, Nov 7 11:30am" (Figma puts the month first here). */
function tomorrowLabel(day: Date, minutes: number): string {
  return `${WEEKDAY_LONG.format(day)}, ${MONTH_SHORT.format(day)} ${day.getDate()} ${chipTime(minutes)}`
}

/** Figma's Custom date: "Fri 6 Nov". */
function customDayLabel(iso: string): string {
  const day = atTime(iso, 0)
  return `${WEEKDAY_SHORT.format(day)} ${day.getDate()} ${MONTH_SHORT.format(day)}`
}

/** The templates for Disqualified, or every one when none is marked for it. */
function disqualifyTemplates(templates: ReadonlyArray<EmailTemplate>): EmailTemplate[] {
  const marked = templates.filter(
    (template) => template.stages.includes('disqualified') || template.stages.includes('all'),
  )
  return marked.length > 0 ? marked : [...templates]
}

type DisqualifyFormProps = Omit<DisqualifyPopoverProps, 'open' | 'onOpenChange' | 'disabled'>

/** The popover's contents, mounted only while it is open. */
function DisqualifyForm({
  jobId,
  candidateName,
  reasons,
  pending,
  onConfirm,
}: DisqualifyFormProps): ReactElement {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [noteOpen, setNoteOpen] = useState(false)
  const [sendEmail, setSendEmail] = useState(true)
  const [templateId, setTemplateId] = useState('')
  const [edited, setEdited] = useState<EmailText | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [when, setWhen] = useState<SendWhen>('now')
  const [time, setTime] = useState(DEFAULT_TIME)
  const [today] = useState(() => new Date())
  const [day, setDay] = useState(() => isoDay(dayAfter(today)))
  const noteRef = useRef<HTMLDivElement>(null)

  const templates = disqualifyTemplates(useEmailTemplates().data ?? [])
  const template = templates.find((item) => item.id === templateId) ?? templates[0]
  const shared = useSharedVariables(jobId)
  const data = { ...shared, ...nameVariables(candidateName) }
  const text: EmailText | null =
    edited ??
    (template
      ? {
          // As the composer does: the subject is a plain field, so what's known is filled in.
          subject: fillKnownVariables(template.subject, data),
          body: template.body,
          templateId: template.id,
        }
      : null)

  const needsNote = reasonNeedsNote(reason)
  const showNote = noteOpen || needsNote
  const sendsAt = when === 'tomorrow' ? atTime(isoDay(dayAfter(today)), time) : atTime(day, time)
  const late = sendEmail && when !== 'now' && sendsAt.getTime() <= today.getTime() + 60_000
  const blocked = !reason || (needsNote && !note.trim()) || (sendEmail && !text)
  // Not in Figma: an email that can't go yet (a link to type in, say) opens in
  // the preview, which says what it needs, rather than a line of red text here.
  const emailUnfinished = Boolean(sendEmail && text && textBlocked(text, [data]))

  if (!reason) {
    return (
      <ReasonPicker
        reasons={reasons}
        onPick={(code) => {
          setReason(code)
          if (reasonNeedsNote(code)) setNoteOpen(true)
        }}
      />
    )
  }

  function confirm(): void {
    rememberReason(reason)
    onConfirm({
      reason,
      note: disqualifyNote(note),
      sendEmail,
      message:
        sendEmail && text
          ? {
              ...filledEmail(text, data),
              template_id: text.templateId || undefined,
              schedule_at: when === 'now' ? undefined : sendsAt.toISOString(),
            }
          : undefined,
    })
  }

  return (
    <div
      // Not in Figma: on a phone it's as wide as the row of buttons over it, up to
      // 400px, and on a short one it scrolls, so its last button is never off
      // the screen.
      className={`absolute top-full right-0 z-20 mt-[4px] flex w-[330px] max-[640px]:right-[10px] max-[640px]:left-[10px] max-[640px]:mt-0 max-[640px]:w-auto max-[640px]:max-w-[400px] max-[640px]:[@media(max-height:620px)]:max-h-[calc(100dvh-135px)] max-[640px]:[@media(max-height:620px)]:overflow-y-auto origin-top-right max-[640px]:origin-top-left flex-col gap-[24px] rounded-lg-10 bg-bg-secondary p-[10px] shadow-md outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium ${MENU_ENTER} ${MENU_KEY_INSTANT}`}
    >
      <div className="flex flex-col gap-[20px]">
        {/* Figma: List Item/Radio selection without its radio, and Change in a 60px column. */}
        <div className="flex items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-[10px] p-[4px]">
            <div className="flex flex-col gap-[10px] py-[7px]">
              {/* Figma's title row is 12px tall. */}
              <p className="flex h-[12px] items-center text-body-xs leading-19_2 text-text-secondary">
                <span className="text-trim-cap">Reason</span>
              </p>
              <p className="text-body-s leading-19_5 font-medium text-trim-cap text-text-primary">
                {reasons.find((item) => item.code === reason)?.label ?? reason}
              </p>
            </div>
          </div>
          <div className="flex w-[60px] shrink-0 flex-col items-stretch pt-[6px]">
            <TextButton size="sm" wrapped underline="never" onClick={() => setReason('')}>
              Change
            </TextButton>
          </div>
        </div>

        <Divider className="w-full" />

        <div className="flex flex-col gap-[18px]">
          <Checkbox
            label="Send email"
            size={11}
            hoverable={false}
            className="self-start"
            checked={sendEmail}
            onChange={(event) => setSendEmail(event.target.checked)}
          />
          {sendEmail ? (
            <div className="flex flex-col gap-[20px]">
              <div className="flex items-center gap-[10px]">
                <FieldLabel top={8}>Template</FieldLabel>
                <div className="min-w-0 flex-1">
                  <InputSelection
                    size="sm"
                    showLabel={false}
                    aria-label="Template"
                    placeholder="Choose a template"
                    options={templates.map((item) => ({ value: item.id, label: item.name }))}
                    value={template?.id ?? ''}
                    onChange={(next) => {
                      setTemplateId(typeof next === 'string' ? next : '')
                      setEdited(null)
                    }}
                  />
                </div>
              </div>
              <div className="flex items-start gap-[10px]">
                <FieldLabel top={4}>Send</FieldLabel>
                <div className="flex min-w-0 flex-1 flex-col items-end justify-center gap-[12px]">
                  <SegmentedControl
                    aria-label="When the email goes"
                    options={SEND_OPTIONS}
                    value={when}
                    onValueChange={setWhen}
                    dividers
                    toggle={false}
                  />
                  {when === 'tomorrow' ? (
                    <TimePick
                      label={tomorrowLabel(dayAfter(today), time)}
                      value={time}
                      onChange={setTime}
                    />
                  ) : null}
                  {when === 'custom' ? (
                    <div className="flex items-center gap-[2px]">
                      <DatePick value={day} min={isoDay(today)} today={today} onChange={setDay} />
                      <TimePick
                        label={chipTime(time)}
                        value={time}
                        onChange={setTime}
                        after={day === isoDay(today) ? today : undefined}
                      />
                    </div>
                  ) : null}
                  {late ? (
                    // Not in Figma: today, at a time that's gone.
                    <p role="alert" className="text-body-xs leading-19_2 text-text-error">
                      Pick a time later than now
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {sendEmail ? (
          <TextButton
            size="md"
            underline="always"
            className="self-start"
            disabled={!text}
            onClick={() => setPreviewing(true)}
          >
            Preview and edit email
          </TextButton>
        ) : null}

        {showNote ? (
          <div ref={noteRef}>
            <NoteField value={note} onChange={setNote} required={needsNote} bare />
          </div>
        ) : null}

        {sendEmail || showNote ? <Divider className="w-full" /> : null}
      </div>

      <div className="flex items-center justify-between pt-[6px]">
        {/* Figma keeps "Add note" under an open note; it hides it instead (the
            user's call, 30 Dec). What was written stays and is still saved, so
            it then says "Show note". A note that's needed can't be hidden. */}
        {needsNote ? null : (
          <TextButton
            size="md"
            wrapped
            underline="never"
            iconLeft={<DashboardIcon name={noteOpen ? 'minus-solid' : 'plus-solid'} size={11} />}
            onClick={() => {
              setNoteOpen(!noteOpen)
              if (!noteOpen)
                requestAnimationFrame(() => noteRef.current?.querySelector('textarea')?.focus())
            }}
          >
            {noteOpen ? 'Hide note' : note.trim() ? 'Show note' : 'Add note'}
          </TextButton>
        )}
        <Button
          variant="primary"
          accent="blue"
          size="sm"
          className="ml-auto"
          disabled={blocked || late || pending}
          loading={pending}
          onClick={() => (emailUnfinished ? setPreviewing(true) : confirm())}
        >
          Disqualify
        </Button>
      </div>

      {previewing && text ? (
        <PreviewDialog
          jobId={jobId}
          candidateName={candidateName}
          data={data}
          initial={text}
          reason={reasons.find((item) => item.code === reason)?.label ?? reason}
          onCancel={() => setPreviewing(false)}
          onSave={(next) => {
            setEdited(next)
            setPreviewing(false)
          }}
        />
      ) : null}
    </div>
  )
}

/** Figma's .Subcomponents/label-wrapper in a 100px column: 13px semibold. */
function FieldLabel({ top, children }: { top: 4 | 8; children: ReactNode }): ReactElement {
  return (
    <div
      className={`flex h-[26px] w-[100px] shrink-0 flex-col ${top === 8 ? 'pt-[8px]' : 'justify-center pt-[4px]'}`}
    >
      <p className="pb-[4px] pl-[3px] text-body-s leading-19_5 font-semibold text-trim-cap text-text-primary">
        {children}
      </p>
    </div>
  )
}

/** The first step: Figma's Floating Input of reasons, with Recently used on top. */
function ReasonPicker({
  reasons,
  onPick,
}: {
  reasons: ReadonlyArray<DisqualifyReason>
  onPick: (code: string) => void
}): ReactElement {
  const [query, setQuery] = useState('')
  const [recent] = useState(recentReasons)
  const sections = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const groups = DISQUALIFY_REASON_GROUPS.map((group) => ({
      title: group.title,
      reasons: group.reasons.filter((item) => item.label.toLowerCase().includes(needle)),
    }))
    const recentRows = needle
      ? []
      : recent.flatMap((code) => {
          const found = reasons.find((item) => item.code === code)
          return found ? [found] : []
        })
    return [
      ...(recentRows.length > 0 ? [{ title: 'Recently used', reasons: recentRows }] : []),
      ...groups,
    ].filter((group) => group.reasons.length > 0)
  }, [query, reasons, recent])

  return (
    <FloatingInput
      width={246}
      maxHeight={311}
      // Not in Figma: on a phone it lines up with Disqualify, the row's left button.
      className={`absolute top-full right-0 z-20 mt-[4px] origin-top-right max-[640px]:right-auto max-[640px]:left-[10px] max-[640px]:mt-0 max-[640px]:origin-top-left ${MENU_ENTER} ${MENU_KEY_INSTANT}`}
      listProps={{ 'aria-label': 'Reason for disqualifying' }}
      search={
        <FloatingInputSearch
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a reason"
          aria-label="Search a reason"
        />
      }
    >
      {sections.map((section, index) => (
        <FloatingInputSection
          key={section.title}
          title={section.title}
          border={index < sections.length - 1}
        >
          {section.reasons.map((item) => (
            <ListItemDefault
              key={`${section.title}-${item.code}`}
              mainText={item.label}
              onClick={() => onPick(item.code)}
            />
          ))}
        </FloatingInputSection>
      ))}
      {sections.length === 0 ? (
        <p className="px-[10px] py-[8px] text-body-xs leading-19_2 text-text-tertiary">
          No reasons match
        </p>
      ) : null}
    </FloatingInput>
  )
}

/** A chip's open state, closed by a press outside it or Escape. */
function useChipMenu() {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useDismiss(open, { inside: [root], onDismiss: () => setOpen(false) })
  return { open, setOpen, root }
}

/** The Time input's list, less the panel's own padding above and below. */
const LIST_HEIGHT =
  TIME_LIST.height.down - FLOATING_PANEL.padding.top - FLOATING_PANEL.padding.bottom

/** Figma's Text button chip (13px, wrapped, chevron) that opens the time list under it. */
function TimePick({
  label,
  value,
  onChange,
  after,
}: {
  label: string
  value: number
  onChange: (minutes: number) => void
  /** Today: only the times still to come. */
  after?: Date
}): ReactElement {
  const { open, setOpen, root } = useChipMenu()
  const listId = useId()
  /** Opened from the keyboard, so the chosen time is lit for the arrow keys. */
  const [keyed, setKeyed] = useState(false)
  const floor = after ? after.getHours() * 60 + after.getMinutes() : -1
  const times = TIMES.filter((minutes) => minutes > floor)

  // The chosen time at the top when the list opens, as in the Time input.
  useEffect(() => {
    const list = open ? document.getElementById(listId) : null
    if (!list) return
    const [first] = list.querySelectorAll<HTMLElement>('[role="option"]')
    const chosen = list.querySelector<HTMLElement>('[aria-selected="true"]')
    if (first && chosen) list.scrollTop = chosen.offsetTop - first.offsetTop
    list.focus({ preventScroll: true })
  }, [open, listId])

  return (
    <div ref={root} className="relative">
      <TextButton
        size="md"
        wrapped
        underline="never"
        aria-haspopup="listbox"
        aria-expanded={open}
        iconRight={<DashboardIcon name="chev-down-solid" size={10} />}
        onClick={(event) => {
          // A press from the keyboard has no click count.
          setKeyed(event.detail === 0)
          setOpen(!open)
        }}
      >
        {label}
      </TextButton>
      {open ? (
        <div className="absolute top-full right-0 z-20 mt-[3px]">
          {/* Figma has Slots here, with a fade over the last row. The user
              asked for the Time input's list instead (30 Dec). */}
          <FloatingInput
            width={128}
            maxHeight={LIST_HEIGHT}
            fade={TIME_LIST.fade}
            initialActiveId={keyed ? `${listId}-${value}` : undefined}
            listProps={{ id: listId, 'aria-label': 'Time', tabIndex: -1 }}
          >
            <FloatingInputSection>
              {times.map((minutes) => (
                <ListItemSelected
                  key={minutes}
                  id={`${listId}-${minutes}`}
                  size={TIME_LIST.row.size}
                  withIcon={false}
                  mainText={listTime(minutes)}
                  selected={minutes === value}
                  onClick={() => {
                    onChange(minutes)
                    setOpen(false)
                    root.current?.querySelector('button')?.focus()
                  }}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </div>
      ) : null}
    </div>
  )
}

/** Figma's date chip ("Fri 6 Nov") that opens the Calendar, Tight and wrapped. */
function DatePick({
  value,
  min,
  today,
  onChange,
}: {
  value: string
  min: string
  today: Date
  onChange: (iso: string) => void
}): ReactElement {
  const { open, setOpen, root } = useChipMenu()
  return (
    <div ref={root} className="relative">
      <TextButton
        size="md"
        wrapped
        underline="never"
        aria-haspopup="dialog"
        aria-expanded={open}
        iconRight={<DashboardIcon name="chev-down-solid" size={10} />}
        onClick={() => setOpen(!open)}
      >
        {customDayLabel(value)}
      </TextButton>
      {open ? (
        <div className="absolute top-full right-0 z-20 mt-[3px]">
          <Calendar
            value={value}
            min={min}
            today={today}
            spacing="tight"
            onSelect={(iso) => {
              onChange(iso)
              setOpen(false)
            }}
          />
        </div>
      ) : null}
    </div>
  )
}

/**
 * "Preview and edit email": the content of Figma's Disqualification email
 * (11311:250515), with this title and Cancel and Save instead of its Disqualify
 * & send and Back (the user's call, 30 Dec). Save keeps the edits for this
 * disqualification only.
 */
function PreviewDialog({
  jobId,
  candidateName,
  data,
  initial,
  reason,
  onCancel,
  onSave,
}: {
  jobId: string
  candidateName: string
  data: ReturnType<typeof nameVariables>
  initial: EmailText
  /** The reason's words, over the email. */
  reason: string
  onCancel: () => void
  onSave: (text: EmailText) => void
}): ReactElement {
  const [text, setText] = useState(initial)
  return (
    <EmailDialog
      title="Preview and edit email"
      icon={<DashboardIcon name="envelope-solid" size={14} />}
      reason={reason}
      onClose={onCancel}
    >
      <ComposerWindow
        jobId={jobId}
        recipients={[candidateName]}
        data={data}
        checks={[data]}
        surface="plain"
        value={text}
        onValueChange={setText}
      />
      <div className="px-[10px] pb-[10px]">
        <ModalActions>
          <Button variant="primary" accent="default" size="md" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            accent="blue"
            size="md"
            disabled={textBlocked(text, [data])}
            onClick={() => onSave(text)}
          >
            Save
          </Button>
        </ModalActions>
      </div>
    </EmailDialog>
  )
}

export { DisqualifyPopover }
export type { DisqualifyPopoverProps }
