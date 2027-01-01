'use client'

import { useId, useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Divider, TextButton, UserChip } from '@/components/ui'
import { AttendeeAvatar, Dot, EventMenu } from '@/components/ui/event-row'
import { EVENT_MOTION } from '@/components/ui/event-row/event-row.figma'
import {
  ACTIVE,
  DETAIL,
  DETAIL_STATE,
  FOCUS,
  HEIGHT,
  HOVER,
  LABEL,
  LINE,
  MORE,
  ROW,
  TITLE,
} from '@/components/ui/event-row/row-styles'
import { Status, type StatusProps } from '@/components/ui/status'
import { offerEventLabel, type Offer } from '@/lib/applications/communications'
import { formatDate, formatDateTime } from '@/lib/dates'
import { colourFor } from '@/lib/jobs/api'
import { useOfferAudit, usePeople } from '@/lib/queries'

import type { ContractSigner } from '@/lib/contracts/contract'
import type { JobManager } from '@/lib/jobs/types'

const STATUS: Record<string, { label: string; status: StatusProps['status']; icon: string }> = {
  draft: { label: 'Draft', status: 'neutral', icon: 'pencil-solid' },
  sent: { label: 'Sent', status: 'info', icon: 'paper-airplane-solid' },
  viewed: { label: 'Viewed', status: 'info', icon: 'eye-solid' },
  signed: { label: 'Signed', status: 'success', icon: 'check-badge-solid' },
  declined: { label: 'Declined', status: 'error', icon: 'x-circle-solid' },
  failed: { label: 'Not delivered', status: 'error', icon: 'exclamation-triangle-solid' },
  expired: { label: 'Expired', status: 'warning', icon: 'clock-solid' },
  withdrawn: { label: 'Withdrawn', status: 'neutral', icon: 'minus-circle-solid' },
}

interface OfferRowProps {
  jobId: string
  appId: string
  offer: Offer
  candidateName: string
  /** Who signs for the company. */
  signers?: ReadonlyArray<ContractSigner>
  /** "Edit Contract", or what opening it is called once it's over. */
  contractLabel: string
  /** Each button and menu row only shows when its handler is set. */
  onContract?: () => void
  onSend?: () => void
  onResend?: () => void
  onWithdraw?: () => void
  onSignedCopy?: () => void
}

interface Signature {
  id: string
  person: Pick<JobManager, 'name' | 'colour' | 'avatarUrl'>
  role: string
  signed: boolean
  /** "Signed 29 Dec 2026", or why there's no signature. */
  text: string
}

/** The candidate, then everyone asked to sign for the company, and whether each has. */
function signaturesOf(
  offer: Offer,
  candidateName: string,
  signers: ReadonlyArray<ContractSigner>,
  people: ReadonlyArray<JobManager>,
): Signature[] {
  // Nobody can sign one that is over.
  const over = ['declined', 'expired', 'withdrawn'].includes(offer.status)
  const words = (signed: boolean, at: string, waiting: string): string =>
    signed ? `Signed ${formatDate(at)}`.trim() : over ? 'Didn’t sign' : waiting
  const candidateSigned = offer.status === 'signed' || Boolean(offer.signedAt)
  return [
    {
      id: 'candidate',
      person: { name: candidateName, colour: 'green' },
      role: 'Candidate',
      signed: candidateSigned,
      text:
        offer.status === 'declined'
          ? 'Declined'
          : words(
              candidateSigned,
              offer.signedAt,
              offer.status === 'draft' ? 'Not sent to them yet' : 'Not signed yet',
            ),
    },
    ...signers.map((signer) => {
      const known = people.find((person) => person.email && person.email === signer.email)
      const signed = signer.status === 'signed'
      return {
        id: signer.id,
        person: known ?? {
          name: signer.name || signer.email,
          colour: colourFor(signer.email || signer.name),
        },
        role: known?.team || 'Company',
        signed,
        text: words(signed, signer.signedAt, 'Not signed yet'),
      }
    }),
  ]
}

/** What happened last, and when. */
function latest(offer: Offer): { label: string; text: string } | null {
  if (offer.signedAt) {
    const by = offer.signedName ? ` by ${offer.signedName}` : ''
    return { label: 'Signed', text: `${formatDateTime(offer.signedAt)}${by}` }
  }
  if (offer.declinedAt) return { label: 'Declined', text: formatDateTime(offer.declinedAt) }
  if (offer.viewedAt) return { label: 'Viewed', text: formatDateTime(offer.viewedAt) }
  if (offer.sentAt) return { label: 'Sent', text: formatDateTime(offer.sentAt) }
  return null
}

/**
 * An offer, drawn as an event's row (components/ui/event-row) with the same
 * parts and motion: the user's call, 31 Dec, since Figma has no Offers tab. It has
 * the Offer stage's icon in place of a date. Clicking it shows what happened to it.
 */
function OfferRow({
  jobId,
  appId,
  offer,
  candidateName,
  signers = [],
  contractLabel,
  onContract,
  onSend,
  onResend,
  onWithdraw,
  onSignedCopy,
}: OfferRowProps): ReactElement {
  const detailsId = useId()
  const details = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  // Asked for on the first open, and kept while the row closes.
  const [opened, setOpened] = useState(false)
  const [menuMounted, setMenuMounted] = useState(false)
  const audit = useOfferAudit(jobId, appId, opened && offer.status !== 'draft' ? offer.id : null)

  const people = usePeople()

  // Nothing has happened to a draft yet, unless the team was asked to sign it.
  const isDraft = offer.status === 'draft'
  const hasDetails = !isDraft || signers.length > 0
  const last = latest(offer)
  const state = STATUS[offer.status]
  const hasMenu = Boolean(onResend || onWithdraw)
  const hasButtons = Boolean(onContract || onSend || onSignedCopy)
  const titleWidth = hasMenu ? 'max-w-full @max-[480px]:max-w-[calc(100%-28px)]' : 'max-w-full'
  // As a cancelled event's.
  const titleColour = offer.status === 'withdrawn' ? 'text-text-secondary' : 'text-text-primary'
  const facts = [
    offer.compensation,
    offer.startDate ? `Starts ${formatDate(offer.startDate.slice(0, 10))}` : '',
  ].filter(Boolean)

  function toggle(): void {
    setOpened(true)
    setOpen(!open)
  }

  /** Clicking the open details closes them, unless it was to select text. */
  function onRowClick(event: MouseEvent<HTMLDivElement>): void {
    const target = event.target as Element
    const inDetails = target === event.currentTarget || details.current?.contains(target)
    if (!open || !inDetails) return
    const selection = window.getSelection()
    if (selection?.toString() && details.current?.contains(selection.anchorNode)) return
    toggle()
  }

  const button = (label: string, icon: string, onClick: () => void): ReactNode => (
    <TextButton
      size="sm"
      wrapped
      underline="never"
      iconLeft={<DashboardIcon name={icon} size={10} />}
      onClick={onClick}
      className="relative"
    >
      {label}
      <span className="sr-only">: {offer.title}</span>
    </TextButton>
  )

  const rows: Array<{ label: string; value: ReactNode }> = [
    ...(last ? [{ label: last.label, value: last.text }] : []),
    ...(offer.declineReason ? [{ label: 'Reason', value: offer.declineReason }] : []),
    {
      label: 'Signatures',
      value: (
        <ul role="list" className="flex flex-col gap-[8px]">
          {signaturesOf(offer, candidateName, signers, people.data ?? []).map((signature) => (
            <li key={signature.id} className="flex flex-wrap items-center gap-x-[4px]">
              <UserChip
                order="horizontal"
                name={signature.person.name}
                subText={`(${signature.role})`}
                avatar={
                  <AttendeeAvatar
                    avatar={<PersonAvatar person={signature.person} size={24} circular />}
                    reply={signature.signed ? 'accepted' : 'awaiting'}
                    label={signature.signed ? 'Signed' : 'Not signed'}
                  />
                }
              />
              <span className={`${LINE} flex items-center gap-[4px] @max-[560px]:pl-[32px]`}>
                <span className="contents @max-[560px]:hidden">
                  <Dot />
                </span>
                {signature.text}
              </span>
            </li>
          ))}
        </ul>
      ),
    },
    ...(isDraft
      ? []
      : [
          {
            label: 'History',
            value: audit.isError ? (
              'We couldn’t load the history.'
            ) : audit.data ? (
              <ol className="flex flex-col gap-[10px]">
                {audit.data.map((event) => (
                  <li key={event.id} className="text-trim-cap-lines">
                    {offerEventLabel(event)} ⋅ {formatDateTime(event.at)}
                    {event.ip ? ` ⋅ ${event.ip}` : ''}
                  </li>
                ))}
              </ol>
            ) : (
              'Loading…'
            ),
          },
        ]),
  ]

  return (
    <div
      data-state={open ? 'open' : 'closed'}
      onClick={onRowClick}
      className={`@container ${ROW} ${open || menuMounted ? ACTIVE : HOVER} ${FOCUS} ${menuMounted ? 'z-10' : ''}`}
    >
      <div className="relative z-10 flex w-full items-center justify-between @max-[560px]:flex-col @max-[560px]:items-start @max-[560px]:gap-[12px]">
        <div className="flex w-full min-w-0 flex-1 items-center gap-[7px] @max-[480px]:items-start">
          {/* A booking link's tile (booking-row.tsx). */}
          <span className="flex size-[44px] shrink-0 items-center justify-center rounded-sm-7 bg-bg-secondary text-text-secondary shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium)]">
            <DashboardIcon name="briefcase-solid" size={20} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col items-start gap-[10px] @max-[480px]:py-[6px]">
            {hasDetails ? (
              <button
                type="button"
                data-event-toggle=""
                aria-expanded={open}
                aria-controls={detailsId}
                onClick={toggle}
                title={offer.title}
                // It covers the whole header, so a click anywhere on it opens the row.
                className={`${titleWidth} cursor-default text-left outline-none after:absolute after:-inset-[8px] after:rounded-lg-12`}
              >
                <span className={`${TITLE} ${titleColour} max-w-full`}>{offer.title}</span>
              </button>
            ) : (
              <span title={offer.title} className={`${TITLE} ${titleColour} ${titleWidth}`}>
                {offer.title}
              </span>
            )}
            <div className="flex flex-wrap items-center gap-x-[4px] gap-y-[6px]">
              {facts.map((fact) => (
                <span key={fact} className="contents">
                  <span className={LINE}>{fact}</span>
                  <Dot />
                </span>
              ))}
              <Status size="small" status={state?.status ?? 'neutral'} icon={state?.icon}>
                {state?.label ?? offer.status}
              </Status>
            </div>
          </div>
        </div>

        {hasButtons || hasMenu ? (
          <div
            className={`flex shrink-0 items-center gap-[2px] @max-[560px]:self-end ${hasButtons ? '@max-[480px]:self-start @max-[480px]:pl-[45px]' : MORE}`}
          >
            {onSignedCopy ? button('Signed copy', 'arrow-down-tray-solid', onSignedCopy) : null}
            {onSend ? button('Send', 'paper-airplane-solid', onSend) : null}
            {onContract
              ? button(
                  contractLabel,
                  contractLabel.startsWith('Edit') ? 'pencil-solid' : 'document-text-solid',
                  onContract,
                )
              : null}
            {hasMenu ? (
              <EventMenu
                title={offer.title}
                width={160}
                className={hasButtons ? MORE : ''}
                onResend={onResend}
                onCancel={onWithdraw}
                cancelLabel="Withdraw"
                onMountedChange={setMenuMounted}
              />
            ) : null}
          </div>
        ) : null}
      </div>

      {hasDetails ? (
        <div
          ref={details}
          id={detailsId}
          inert={!open}
          className={`grid w-full transition-[grid-template-rows] ease-figma-out motion-reduce:transition-none ${open ? HEIGHT.open : HEIGHT.closed}`}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="flex flex-col gap-[8px] pt-[8px]">
              <div className="px-[6px] py-[2px]">
                <Divider padded />
              </div>
              <dl className="flex flex-col gap-[4px] pt-[4px] pb-[12px] pl-[52px] @max-[560px]:pl-[6px]">
                {rows.map(({ label, value }, index) => (
                  <div
                    key={label}
                    className={`${DETAIL} ${open ? DETAIL_STATE.open : DETAIL_STATE.closed}`}
                    style={{
                      transitionDelay: open ? `${index * EVENT_MOTION.details.stagger}ms` : '0ms',
                    }}
                  >
                    <div
                      // The people have an event's attendees' space.
                      className={`flex items-start gap-[7px] ${label === 'Signatures' ? 'py-[10px]' : 'py-[6px]'}`}
                    >
                      <dt className={LABEL}>{label}</dt>
                      <dd className="min-w-0 flex-1 text-body-xs wrap-anywhere whitespace-pre-line text-text-secondary">
                        {typeof value === 'string' ? (
                          <p className="text-trim-cap-lines">{value}</p>
                        ) : (
                          value
                        )}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export { OfferRow }
