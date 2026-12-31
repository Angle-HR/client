'use client'

import Image from 'next/image'
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'

import { useAnchor } from '@/components/applications/events/pickers'
import { AddSignatureDialog } from '@/components/contracts/add-signature-dialog'
import { AnswerField } from '@/components/contracts/answer-field'
import { ContractDocumentView } from '@/components/contracts/contract-document'
import { MenuUnder } from '@/components/contracts/contract-menus'
import { QuestionDialog, Sentence } from '@/components/contracts/question-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { JobToast, type JobToastState } from '@/components/jobs/job-toast'
import {
  Button,
  Checkbox,
  FlowButton,
  IconButton,
  InputSelection,
  ListItemDefault,
  TextButton,
  TextInput,
  Textarea,
} from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { getApiError, getFieldErrors } from '@/lib/api-error'
import { PAGE_WIDTH, fieldsLeft, fieldsToFill } from '@/lib/contracts/fields'
import { downloadFrom } from '@/lib/download'
import { useDeclineOffer, useSignOffer } from '@/lib/mutations'
import { requests } from '@/lib/requests'

import type { PublicOffer } from '@/lib/applications/offers'
import type { ContractDocument, ContractField, FieldValues } from '@/lib/contracts/contract'

/** Figma 11311:258971. */
const DECLINE_REASONS = [
  'Accepted another offer',
  'Salary or benefits',
  'Role isn’t the right fit',
  'Location or working pattern',
  'Personal reasons',
  'Other',
]

function messageOf(cause: unknown): string {
  const message =
    getFieldErrors(cause)[0]?.message ||
    getApiError(cause)?.message ||
    'That did not go through. Try again.'
  return message.charAt(0).toUpperCase() + message.slice(1)
}

const today = (): string => {
  const now = new Date()
  const two = (value: number): string => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/** The contract, as the one signing it sees it (Figma: Contract User View, 11311:258346). */
function SigningPage({ token, offer }: { token: string; offer: PublicOffer }): ReactElement {
  const sign = useSignOffer(token)
  const decline = useDeclineOffer(token)
  const document = documentOf(offer)
  const { party } = offer
  const [values, setValues] = useState<FieldValues>({})
  // The field Back and Next are on, and whether Next was pressed with it empty.
  const [onId, setOnId] = useState<string | null>(null)
  const [missingId, setMissingId] = useState<string | null>(null)
  const [signingId, setSigningId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'submit' | 'decline' | null>(null)
  const [toast, setToast] = useState<JobToastState | null>(null)
  const menu = useAnchor<HTMLButtonElement>()
  const page = useRef<HTMLDivElement>(null)

  const fields = fieldsToFill(document.fields, party)
  const left = fieldsLeft(document.fields, party, values)
  const done = left.length === 0
  const hasSignature = fields.some((field) => field.kind === 'signature')
  const started = Object.keys(values).length > 0

  // Nothing filled in here is kept until it's submitted.
  useEffect(() => {
    if (!started) return
    const ask = (event: BeforeUnloadEvent): void => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [started])

  function goTo(field: ContractField | undefined): void {
    if (!field) return
    setOnId(field.id)
    const box = page.current?.querySelector<HTMLElement>(`[data-field="${field.id}"]`)
    if (!box) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    box.scrollIntoView?.({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
    const control = box.matches('button') ? box : box.querySelector<HTMLElement>('input, button')
    control?.focus({ preventScroll: true })
  }

  function next(): void {
    const at = fields.findIndex((field) => field.id === onId)
    const here = fields[at]
    if (here && left.includes(here)) {
      setMissingId(here.id)
      goTo(here)
      return
    }
    setMissingId(null)
    goTo(fields.slice(at + 1).find((field) => left.includes(field)) ?? left[0])
  }

  function answer(field: ContractField, value: string): void {
    setValues((all) => ({ ...all, [field.id]: value }))
    setOnId(field.id)
    if (value) setMissingId((id) => (id === field.id ? null : id))
  }

  async function downloadCopy(): Promise<void> {
    try {
      const link = await requests.getPublicOfferDocument(token)
      if (!link.url) throw new Error('No file')
      await downloadFrom(link.url, link.filename || 'Contract.pdf')
    } catch {
      setToast({
        id: Date.now(),
        kind: 'error',
        message: 'Couldn’t create the PDF.',
        action: { label: 'Try again', onClick: () => void downloadCopy() },
      })
    }
  }

  return (
    <>
      <SigningFrame
        jobTitle={offer.jobTitle || offer.title}
        note={
          left.length ? `${left.length} required field${left.length === 1 ? '' : 's'} left` : ''
        }
        banner={
          missingId ? (
            <StatusRow tone="missing">This field is required</StatusRow>
          ) : done && fields.length ? (
            <StatusRow tone="done">
              You have completed all required fields. Please click ‘Finish’.
            </StatusRow>
          ) : null
        }
        actions={
          <>
            <FlowButton
              size="xs"
              iconPrefix={<DashboardIcon name="chevron-left-solid" size={14} />}
              disabled={fields.findIndex((field) => field.id === onId) < 1}
              onClick={() => {
                setMissingId(null)
                goTo(fields[fields.findIndex((field) => field.id === onId) - 1])
              }}
            >
              Back
            </FlowButton>
            <FlowButton
              size="xs"
              variant="primary"
              iconSuffix={<DashboardIcon name="chevron-right-solid" size={14} />}
              onClick={done ? () => setDialog('submit') : next}
            >
              {done ? 'Finish' : 'Next'}
            </FlowButton>
            <IconButton
              ref={menu.button}
              variant="tertiary"
              size="sm"
              aria-label="More actions"
              aria-haspopup="listbox"
              aria-expanded={menu.anchor !== null}
              icon={<DashboardIcon name="ellipsis-vertical-solid" size={14} />}
              onClick={menu.toggle}
            />
          </>
        }
      >
        <ScaledPage>
          <ContractDocumentView
            ref={page}
            document={document}
            title={offer.title}
            renderField={(field) => {
              const mine = field.party === party
              return (
                <AnswerField
                  key={field.id}
                  field={field}
                  value={(mine ? values : offer.values)[field.id] ?? ''}
                  names={offer.names}
                  company={offer.company}
                  signedOn={mine ? today() : offer.signedOn[field.party]}
                  missing={missingId === field.id}
                  onChange={mine ? (value) => answer(field, value) : undefined}
                  onSign={mine ? () => setSigningId(field.id) : undefined}
                />
              )
            }}
          />
        </ScaledPage>
      </SigningFrame>

      {menu.anchor ? (
        <MenuUnder anchor={menu.anchor} button={menu.button} onClose={menu.close}>
          <FloatingInput width={156} listProps={{ 'aria-label': 'More actions' }}>
            <FloatingInputSection border={party === 'candidate'}>
              <ListItemDefault
                icon={<DashboardIcon name="arrow-down-tray-outline" size={14} />}
                mainText="Download"
                onClick={() => {
                  menu.close()
                  void downloadCopy()
                }}
              />
              <ListItemDefault
                icon={<DashboardIcon name="printer-outline" size={14} />}
                mainText="Print"
                onClick={() => {
                  menu.close()
                  // Once the menu is off the page.
                  window.setTimeout(() => window.print(), 50)
                }}
              />
            </FloatingInputSection>
            {/* A colleague asked to sign has nothing to decline. */}
            {party === 'candidate' ? (
              <FloatingInputSection>
                <ListItemDefault
                  icon={<DashboardIcon name="x-circle-outline" size={14} />}
                  mainText="Decline to Sign"
                  danger
                  onClick={() => {
                    menu.close()
                    setDialog('decline')
                  }}
                />
              </FloatingInputSection>
            ) : null}
          </FloatingInput>
        </MenuUnder>
      ) : null}
      {signingId ? (
        <AddSignatureDialog
          name={offer.signerName}
          onInsert={(image) => {
            const field = fields.find((item) => item.id === signingId)
            if (field) answer(field, image)
            setSigningId(null)
          }}
          onClose={() => setSigningId(null)}
        />
      ) : null}
      {dialog === 'submit' ? (
        <SubmitDialog
          offer={offer}
          askName={!hasSignature}
          pending={sign.isPending}
          error={sign.error ? messageOf(sign.error) : undefined}
          // The API refuses `values` today, so an offer of words alone goes without them.
          onSubmit={(name) =>
            sign.mutate({
              full_name: name,
              consent: true,
              values: offer.document ? values : undefined,
            })
          }
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog === 'decline' ? (
        <DeclineDialog
          company={offer.company}
          pending={decline.isPending}
          error={decline.error ? messageOf(decline.error) : undefined}
          // Nor does it take a message, which goes with the reason on such an offer.
          onDecline={({ reason, message }) =>
            decline.mutate(
              offer.document
                ? { reason, message }
                : {
                    reason:
                      [reason, message].filter(Boolean).join(': ').slice(0, 1000) || undefined,
                  },
            )
          }
          onClose={() => setDialog(null)}
        />
      ) : null}
      <JobToast toast={toast} onDismiss={() => setToast(null)} />
    </>
  )
}

/** An offer of words alone, as the API has them today, gets the same page with no fields. */
function documentOf(offer: PublicOffer): ContractDocument {
  return (
    offer.document ?? {
      source: 'template',
      templateId: '',
      body: offer.body,
      file: null,
      fields: [],
    }
  )
}

/** The page's frame: its header, a line saying where things stand, and the footer. */
function SigningFrame({
  jobTitle,
  note = '',
  chip,
  banner,
  actions,
  children,
}: {
  jobTitle: string
  note?: string
  chip?: ReactNode
  banner?: ReactNode
  actions?: ReactNode
  children: ReactNode
}): ReactElement {
  return (
    <div className="flex min-h-dvh flex-col bg-bg-primary print:bg-transparent">
      <div className="sticky top-0 z-10 print:hidden">
        <header className="flex min-h-[45px] items-center justify-between gap-[12px] bg-bg-secondary px-[40px] py-[6px] max-sm:px-[16px]">
          {/* Stacked on a phone, where there's no room for both in a row. */}
          <div className="flex min-w-0 items-center gap-[4px] max-sm:flex-col max-sm:items-start max-sm:gap-0">
            <h1 className="max-w-full truncate text-body-s font-medium text-text-primary">
              Offer letter{jobTitle ? ` · ${jobTitle}` : ''}
            </h1>
            {note ? (
              <p aria-live="polite" className="shrink-0 text-caption-m text-text-tertiary">
                ⋅ {note} ⋅
              </p>
            ) : null}
            {chip}
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-[6px]">{actions}</div> : null}
        </header>
        {banner}
      </div>
      <main className="flex flex-1 flex-col items-center px-[16px] pt-[32px] pb-[44px] print:p-0">
        {children}
      </main>
      <footer className="flex flex-wrap items-center justify-center gap-[22px] px-[16px] pb-[60px] text-caption-s text-text-secondary print:hidden">
        <TextButton
          size="xs"
          href="https://tryopenhr.com"
          target="_blank"
          iconRight={<DashboardIcon name="arrow-top-right-on-square-outline" size={9} />}
          iconRightSize={9}
        >
          Powered by Open HR
        </TextButton>
        <span>Copyright © {new Date().getFullYear()}. All rights reserved</span>
      </footer>
    </div>
  )
}

const STATUS = {
  missing: {
    row: 'bg-bg-table-template-pin',
    icon: 'exclamation-triangle-solid',
    colour: 'text-bg-table-icon-template-pin',
  },
  done: {
    row: 'bg-bg-table-draft',
    icon: 'check-circle-solid',
    colour: 'text-bg-table-icon-draft',
  },
} as const

function StatusRow({
  tone,
  children,
}: {
  tone: keyof typeof STATUS
  children: ReactNode
}): ReactElement {
  const { row, icon, colour } = STATUS[tone]
  return (
    // On its own surface: the page scrolls under it.
    <div role="status" className="bg-bg-secondary">
      <div
        className={`flex min-h-[32px] items-center justify-center gap-[8px] px-[16px] py-[4px] text-body-xs font-medium text-text-primary ${row}`}
      >
        <span className={`inline-flex shrink-0 ${colour}`}>
          <DashboardIcon name={icon} size={14} />
        </span>
        {children}
      </div>
    </div>
  )
}

/** Not in Figma, which is only drawn on desktop: a narrow screen gets the whole page, smaller. */
function ScaledPage({ children }: { children: ReactNode }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const node = box.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(Math.min(1, entry.contentRect.width / PAGE_WIDTH))
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={box} className="flex w-full justify-center">
      <div style={{ zoom: scale }}>{children}</div>
    </div>
  )
}

/** Submit contract (Figma 11311:258744). */
function SubmitDialog({
  offer,
  askName,
  pending,
  error,
  onSubmit,
  onClose,
}: {
  offer: PublicOffer
  /** With no signature on the contract, their typed name is it. Not in Figma. */
  askName: boolean
  pending: boolean
  error?: string
  onSubmit: (name: string) => void
  onClose: () => void
}): ReactElement {
  const [name, setName] = useState(askName ? '' : offer.signerName)
  const [agreed, setAgreed] = useState(false)
  return (
    <QuestionDialog
      title="Submit contract"
      icon="check-circle-solid"
      cancel="Review again"
      confirm="Sign & submit"
      pending={pending}
      disabled={!agreed || name.trim().length < 2}
      error={error}
      onConfirm={() => onSubmit(name.trim())}
      onClose={onClose}
    >
      <Sentence>
        You’re agreeing to the terms in this offer letter. {offer.company || 'The company'} will
        receive your signed copy.
      </Sentence>
      {askName ? (
        <TextInput
          label="Type your full name to sign"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      ) : null}
      <Checkbox
        size={11}
        label={offer.consentText || 'I agree to use electronic records and signatures.'}
        checked={agreed}
        onChange={(event) => setAgreed(event.target.checked)}
      />
    </QuestionDialog>
  )
}

/** Decline Contract (Figma 11311:258869). */
function DeclineDialog({
  company,
  pending,
  error,
  onDecline,
  onClose,
}: {
  company: string
  pending: boolean
  error?: string
  onDecline: (answer: { reason?: string; message?: string }) => void
  onClose: () => void
}): ReactElement {
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  return (
    <QuestionDialog
      title="Decline Contract"
      icon="x-circle-solid"
      cancel="Review again"
      confirm="Decline"
      danger
      pending={pending}
      error={error}
      onConfirm={() =>
        onDecline({ reason: reason || undefined, message: message.trim() || undefined })
      }
      onClose={onClose}
    >
      <Sentence>
        {company || 'The company'} will be notified, and you won’t be able to sign this contract
        afterwards.
      </Sentence>
      <InputSelection
        label="Reason (optional)"
        placeholder=""
        options={DECLINE_REASONS.map((item) => ({ value: item, label: item }))}
        value={reason}
        onChange={(next) => {
          if (typeof next === 'string') setReason(next)
        }}
      />
      <Textarea
        label="Message (optional)"
        showToolbar={false}
        rows={3}
        maxLength={1000}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
    </QuestionDialog>
  )
}

/** The page once there is nothing left to do on it (Figma 11311:258828). */
function FinishedPage({
  title,
  text,
  picture = false,
  action,
}: {
  title: string
  text: string
  picture?: boolean
  action?: ReactNode
}): ReactElement {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg-primary p-[16px]">
      <div className="flex w-[600px] max-w-full flex-col items-center gap-[45px] rounded-[20px] bg-bg-secondary px-[40px] pt-[40px] pb-[44px] text-center">
        {picture ? (
          <Image
            src="/dashboard/illustration/contract-signed.png"
            alt=""
            width={132}
            height={154}
            priority
          />
        ) : null}
        <div className="flex max-w-[368px] flex-col items-center gap-[20px]">
          <div role="status" className="flex flex-col gap-[2px]">
            <h1 className="text-[15.9px] leading-[1.4] font-semibold text-text-primary">{title}</h1>
            <p className="text-body-s leading-19_5 text-text-secondary">{text}</p>
          </div>
          {action}
        </div>
      </div>
    </main>
  )
}

function DownloadSigned({ token }: { token: string }): ReactElement {
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle')
  async function run(): Promise<void> {
    setState('loading')
    try {
      const link = await requests.getPublicOfferDocument(token)
      if (!link.url) throw new Error('No file')
      await downloadFrom(link.url, link.filename || 'Contract.pdf')
      setState('idle')
    } catch {
      setState('failed')
    }
  }
  return (
    <>
      <Button
        variant="secondary"
        accent="blue"
        size="sm"
        loading={state === 'loading'}
        onClick={() => void run()}
      >
        Download a signed copy
      </Button>
      {state === 'failed' ? (
        // The PDF is made after signing and can take a moment.
        <p role="alert" className="text-body-s text-text-secondary">
          The signed copy is not ready yet. Try again in a minute.
        </p>
      ) : null}
    </>
  )
}

export { DownloadSigned, FinishedPage, ScaledPage, SigningFrame, SigningPage }
