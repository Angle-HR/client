'use client'

import { useEffect, useRef, useState, type ReactElement } from 'react'

import { AddressField } from '@/components/applications/address-field'
import { RecipientRow } from '@/components/applications/email-composer'
import { SignatureView } from '@/components/applications/signatures/signature-view'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, IconButton } from '@/components/ui'
import { FileUploadedItem } from '@/components/ui/file-upload'
import { attachmentFormat, type Message } from '@/lib/applications/communications'
import { formatDateTime } from '@/lib/dates'
import { useForwardApplicationEmail } from '@/lib/mutations'
import { usePeople } from '@/lib/queries'

import type { JobManager } from '@/lib/jobs/types'

/** What has been written so far: the teammates' addresses, and the message over the email. */
interface ForwardDraft {
  to: string[]
  note: string
}

interface ForwardComposerProps {
  jobId: string
  appId: string
  message: Message
  /** Who sent the email being forwarded. */
  from: { name: string; email?: string }
  candidateName: string
  draft: ForwardDraft
  onChange: (draft: ForwardDraft) => void
  /** Sent: what to say about it. */
  onDone: (text: string) => void
  onDiscard: () => void
}

/**
 * Passes a sent email on to teammates, written under that email in a card like
 * a reply's, with the email quoted in it as Gmail does (the user's call, 31
 * Dec). Figma has the button (10102:668017) and no more. Teammates only, since
 * these emails hold a candidate's details.
 */
function ForwardComposer({
  jobId,
  appId,
  message,
  from,
  candidateName,
  draft,
  onChange,
  onDone,
  onDiscard,
}: ForwardComposerProps): ReactElement {
  const people = usePeople()
  const forward = useForwardApplicationEmail(jobId, appId)
  const card = useRef<HTMLElement>(null)
  const [refused, setRefused] = useState(false)
  const [nobody, setNobody] = useState(false)

  // It opens under an email that may fill the panel: brought into view, by its
  // top when it is taller than the panel.
  useEffect(() => {
    const element = card.current
    const tall = (element?.offsetHeight ?? 0) > window.innerHeight * 0.6
    element?.scrollIntoView?.({ block: tall ? 'start' : 'nearest' })
  }, [])

  const team = (people.data ?? []).filter((person) => person.id && person.email)
  const chosen = draft.to
    .map((address) => team.find((person) => person.email === address))
    .filter((person): person is JobManager => person !== undefined)
  const problem = refused
    ? 'Choose someone on your team'
    : nobody
      ? 'Add at least one teammate'
      : ''

  function send(): void {
    if (refused || forward.isPending) return
    if (chosen.length === 0) {
      setNobody(true)
      return
    }
    forward.mutate(
      {
        messageId: message.id,
        user_ids: chosen.map((person) => person.id ?? ''),
        note: draft.note.trim() || undefined,
      },
      {
        onSuccess: () =>
          onDone(
            `Email forwarded to ${chosen.length === 1 ? chosen[0]?.name : `${chosen.length} teammates`}`,
          ),
      },
    )
  }

  return (
    <section
      ref={card}
      aria-label="Forward email"
      // The reply's card (EmailComposer's `card` surface), under the panel's stuck tabs.
      className="flex w-full scroll-mt-[60px] scroll-mb-[16px] flex-col gap-[12px] rounded-lg-10 bg-bg-light px-[6px] py-[10px] shadow-slots-xsmall outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
    >
      <h3 className="px-[10px] text-body-s leading-19_5 font-medium text-text-primary">Forward</h3>
      <div className="flex w-full flex-col gap-[4px] px-[10px]">
        <RecipientRow label="To">
          <AddressField
            label="Forward to"
            addresses={draft.to}
            people={team}
            taken={draft.to}
            autoFocus
            teamOnly
            onInvalid={setRefused}
            onChange={(to) => {
              onChange({ ...draft, to })
              setNobody(false)
            }}
          />
        </RecipientRow>
        <p
          role={problem ? 'alert' : undefined}
          className={`pl-[36px] text-body-xs leading-19_2 ${problem ? 'text-text-error' : 'text-text-light'}`}
        >
          {problem || `Teammates only. ${candidateName} won’t be told.`}
        </p>
      </div>
      <div className="flex w-full flex-col gap-[16px] px-[10px]">
        <textarea
          aria-label="Message"
          placeholder="Write a message"
          maxLength={2000}
          value={draft.note}
          onChange={(event) => onChange({ ...draft, note: event.target.value })}
          // It grows with its text, so nothing scrolls inside the panel's own scroll.
          className="block min-h-[60px] w-full resize-none bg-transparent text-body-s leading-19_5 text-text-primary outline-none [field-sizing:content] placeholder:font-medium placeholder:text-text-light"
        />
        <div
          role="group"
          aria-label="Forwarded message"
          className="flex w-full flex-col gap-[16px] text-body-s leading-19_5 text-text-secondary"
        >
          <div className="flex flex-col break-words">
            <p className="text-text-tertiary">---------- Forwarded message ---------</p>
            <p>
              From: <span className="font-semibold text-text-primary">{from.name}</span>
              {from.email ? ` <${from.email}>` : ''}
            </p>
            <p>Date: {formatDateTime(message.sentAt || message.createdAt)}</p>
            <p>Subject: {message.subject || '(No subject)'}</p>
            <p>To: {candidateName}</p>
          </div>
          <p className="break-words whitespace-pre-wrap text-text-primary">{message.body}</p>
          {message.signatureHtml ? <SignatureView html={message.signatureHtml} /> : null}
          {message.attachments.length > 0 ? (
            <ul aria-label="Attachments" className="flex flex-wrap gap-[4px]">
              {message.attachments.map((file) => (
                <li key={file.id}>
                  <FileUploadedItem
                    fileName={file.filename}
                    fileType={attachmentFormat(file)}
                    state="completed"
                    wrapped
                    removable={false}
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      {/* Stuck to the panel's foot while a long email scrolls under it, as a reply's is. */}
      <div className="sticky bottom-0 z-[1] -mb-[10px] flex w-full flex-col gap-[6px] bg-bg-light px-[10px] pt-[10px] pb-[12px]">
        {forward.isError ? (
          <p role="alert" className="text-body-s text-text-error">
            We couldn’t forward this email. Please try again.
          </p>
        ) : null}
        <div className="flex w-full items-center justify-between">
          <Button
            variant="primary"
            accent="blue"
            size="sm"
            loading={forward.isPending}
            onClick={send}
          >
            Send
          </Button>
          <IconButton
            variant="tertiary"
            size="md"
            aria-label="Delete draft"
            tooltip="Delete"
            disabled={forward.isPending}
            onClick={onDiscard}
            icon={<DashboardIcon name="trash-solid" size={14} />}
          />
        </div>
      </div>
    </section>
  )
}

export { ForwardComposer }
export type { ForwardDraft }
