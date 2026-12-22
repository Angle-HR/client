'use client'

import { useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { TextButton } from '@/components/ui'
import { EventMenu } from '@/components/ui/event-row'
import { Status } from '@/components/ui/status'

import type { SentLink } from '@/lib/applications/events'

const LINE = 'text-body-xs text-trim-cap whitespace-nowrap text-text-secondary'

/** "Sent today", "Sent yesterday", "Sent 9 Dec". */
function sentOn(sentAt: string, now: Date): string {
  const at = new Date(sentAt)
  if (Number.isNaN(at.getTime())) return 'Sent'
  const midnight = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const days = Math.round((midnight(now) - midnight(at)) / 86_400_000)
  if (days <= 0) return 'Sent today'
  if (days === 1) return 'Sent yesterday'
  return `Sent ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(at)}`
}

/** A booking link the candidate was sent, waiting for them to pick a time (Figma 12289:176387). */
function BookingRow({
  sent,
  now,
  canAct,
  onCopy,
  onEdit,
  onRemind,
  onCancel,
}: {
  sent: SentLink
  now: Date
  canAct: boolean
  onCopy: () => void
  onEdit: () => void
  onRemind: () => void
  onCancel: () => void
}): ReactElement {
  const [menuMounted, setMenuMounted] = useState(false)
  const { title, durationMinutes } = sent.link
  return (
    <div className={`@container relative ${menuMounted ? 'z-10' : ''}`}>
      <div
        className={`flex w-full items-center justify-between gap-[12px] rounded-lg-12 p-[8px] transition-colors duration-100 ease-figma-out hover:bg-bg-transparent-lighter hover:ease-figma-in @max-[560px]:flex-col @max-[560px]:items-start ${menuMounted ? 'bg-bg-transparent-lighter' : ''}`}
      >
        <div className="flex max-w-full min-w-0 items-center gap-[7px]">
          <span className="flex size-[44px] shrink-0 items-center justify-center rounded-sm-7 bg-bg-secondary text-text-secondary shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium)]">
            <DashboardIcon name="link-solid" size={20} />
          </span>
          <div className="flex min-w-0 flex-col items-start gap-[10px]">
            <p
              title={title}
              className="max-w-full truncate-cap text-body-l font-semibold text-trim-cap text-text-primary"
            >
              {title}
            </p>
            <div className="flex flex-wrap items-center gap-x-[4px] gap-y-[6px]">
              <span className={LINE}>{sentOn(sent.sentAt, now)}</span>
              <span aria-hidden="true" className={LINE}>
                ⋅
              </span>
              <span className={LINE}>{durationMinutes} mins slots</span>
              <span aria-hidden="true" className={LINE}>
                ⋅
              </span>
              <Status size="small" status="warning">
                Not booked yet
              </Status>
            </div>
          </div>
        </div>
        {canAct ? (
          <div className="flex shrink-0 items-center gap-[6px] @max-[560px]:pl-[45px]">
            <TextButton
              size="sm"
              wrapped
              underline="never"
              iconLeft={<DashboardIcon name="document-duplicate-solid" size={10} />}
              onClick={onCopy}
            >
              Copy Link
            </TextButton>
            <div className="flex items-center gap-[2px]">
              <TextButton
                size="sm"
                wrapped
                underline="never"
                iconLeft={<DashboardIcon name="pencil-solid" size={10} />}
                onClick={onEdit}
              >
                Edit booking link
              </TextButton>
              <EventMenu
                title={title}
                width={160}
                onSendReminder={onRemind}
                onCancel={onCancel}
                cancelLabel="Cancel Link"
                onMountedChange={setMenuMounted}
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export { BookingRow }
