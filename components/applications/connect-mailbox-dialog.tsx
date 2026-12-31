'use client'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Divider, FlowButton, Modal } from '@/components/ui'

import type { MailboxProvider } from '@/lib/applications/mailbox'
import type { ReactElement } from 'react'

interface ConnectMailboxDialogProps {
  onConnect: (provider: MailboxProvider) => void
  onClose: () => void
  /** The provider being connected, while it is: its button spins and the other waits. */
  connecting?: MailboxProvider | null
}

/** Figma's Flow Button prefix images (14px), saved from the file. */
function ProviderLogo({ provider }: { provider: MailboxProvider }): ReactElement {
  // A 14px static file: next/image would add nothing here.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/dashboard/logos/${provider}.svg`} alt="" width={14} height={14} />
}

const PROMISES: ReadonlyArray<{ icon: string; text: string }> = [
  { icon: 'check-solid', text: 'Send and respond to emails as you' },
  { icon: 'check-solid', text: 'Add and update events in your calendar' },
  // Figma's wording, kept.
  { icon: 'x-mark-solid', text: 'OpenHR never read your inbox.' },
]

/**
 * Asks to connect the person's own Google or Microsoft account before they
 * first email a candidate or schedule an interview (Figma: Connect email and
 * calendar, 11311:249635 and 10670:730770). Not in the API yet: only the local
 * mock API answers it (lib/applications/mailbox.ts).
 */
function ConnectMailboxDialog({
  onConnect,
  onClose,
  connecting = null,
}: ConnectMailboxDialogProps): ReactElement {
  return (
    <Modal open title="Connect email and calendar" onClose={onClose} width={500} gap={28}>
      <div className="flex flex-col items-center justify-center gap-[12px] py-[10px]">
        <p className="w-full text-body-s leading-19_5 font-medium text-text-secondary">
          Send emails and schedule interviews right from a candidate’s profile.
        </p>
        {/* Figma: List Item/Default rows at 24px with no inset, on their own (not a list to pick from). */}
        <ul className="flex w-full flex-col gap-[3px] py-[8px]">
          {PROMISES.map((item, index) => (
            <li key={item.text} className="flex flex-col gap-[3px]">
              {index > 0 ? (
                // Figma's line here is 0.5px at black 6% (border/notification).
                <Divider width="hairline" padded className="[&>svg]:stroke-border-notification" />
              ) : null}
              <span className="flex h-[24px] items-center gap-[6px] overflow-hidden rounded-sm-7">
                <span className="flex size-[13px] shrink-0 items-center justify-center text-text-tertiary">
                  <DashboardIcon name={item.icon} size={13} />
                </span>
                <span className="min-w-0 flex-1 truncate text-body-s leading-19_5 text-text-secondary">
                  {item.text}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="w-full text-caption-m leading-17_6 text-text-tertiary">
          OpenHR’s use and transfer of information received from Google/Microsoft APIs and will
          adhere to the Google/Microsoft API Services User Data Policy, including the Limited Use
          requirements.
        </p>
      </div>
      {/* Not in Figma: on a phone the three don't fit in a row, so the Connect
          buttons share the width and Cancel goes under them. */}
      <div className="flex items-center justify-end gap-[10px] pt-[6px] max-[560px]:flex-wrap">
        <Button
          variant="tertiary"
          size="md"
          className="max-[560px]:order-last max-[560px]:w-full"
          onClick={onClose}
        >
          Cancel
        </Button>
        {/* Figma oddity, kept: the 25px Flow Button stretched to 32px. */}
        <FlowButton
          variant="secondary"
          size="xs"
          className="h-[32px]! max-[560px]:flex-1"
          loading={connecting === 'google'}
          disabled={connecting === 'microsoft'}
          iconPrefix={<ProviderLogo provider="google" />}
          onClick={() => onConnect('google')}
        >
          Connect Google
        </FlowButton>
        <FlowButton
          variant="secondary"
          size="xs"
          className="h-[32px]! max-[560px]:flex-1"
          loading={connecting === 'microsoft'}
          disabled={connecting === 'google'}
          iconPrefix={<ProviderLogo provider="microsoft" />}
          onClick={() => onConnect('microsoft')}
        >
          Connect Microsoft
        </FlowButton>
      </div>
    </Modal>
  )
}

export { ConnectMailboxDialog }
export type { ConnectMailboxDialogProps }
