'use client'

import { useState, type ReactNode } from 'react'

import { SupportDialog } from '@/components/dashboard/support-dialog'
import { Button, MaskIcon, Modal } from '@/components/ui'

import { useIdleTimeout } from './use-idle-timeout'

/** Figma's note on 6132:42231: "Auto-redirect to login after [120 seconds]". */
const IDLE_LIMIT_MS = 120_000

interface CompanyInactiveDialogsProps {
  open: boolean
  /** The support message has gone to the person's email app. */
  onMessaged: () => void
  /** Nothing was done for two minutes. */
  onIdle: () => void
}

/**
 * The hard block for a dissolved, inactive or insolvent company (6091:17369).
 * Its note: no close icon, no click outside, no Escape; the one way on is
 * "Contact support", whose form can only send or go back; and back to sign-in
 * after two minutes of nothing.
 *
 * Not in Figma: the two minutes don't run while a message is waiting to be
 * sent, so nobody loses what they wrote.
 */
function CompanyInactiveDialogs({
  open,
  onMessaged,
  onIdle,
}: CompanyInactiveDialogsProps): ReactNode {
  const [supportOpen, setSupportOpen] = useState(false)
  const [drafted, setDrafted] = useState(false)
  useIdleTimeout(open && !drafted, IDLE_LIMIT_MS, onIdle)

  return (
    <>
      <Modal
        open={open && !supportOpen}
        onClose={() => undefined}
        dismissible={false}
        title="Company Status Inactive"
        titleAccent="red"
        icon={<MaskIcon src="/dashboard/icons/exclamation-triangle-solid.svg" size={14} />}
        width={584}
      >
        {/* A blank 19.5px line between the two in Figma, measured from the capitals. */}
        <div className="flex flex-col gap-[29.55px] text-body-s leading-19_5 text-text-primary *:text-trim-cap-lines">
          <p>
            Our registry check shows this{' '}
            <strong className="font-medium">company as dissolved, inactive, or insolvent</strong>.
            This could mean the business has genuinely closed, or that the registration details
            entered belong to a defunct entity.
          </p>
          <p>
            Because of this, we&apos;re not able to verify your account automatically. Please{' '}
            <strong className="font-medium">
              contact support with your company registration number and country.
            </strong>{' '}
            We&apos;ll review the record manually and follow up.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          accent="blue"
          size="md"
          className="w-fit"
          aria-haspopup="dialog"
          iconSuffix={<MaskIcon src="/dashboard/icons/arrow-right-circle-solid.svg" size={14} />}
          onClick={() => setSupportOpen(true)}
        >
          Contact support
        </Button>
      </Modal>
      <SupportDialog
        open={open && supportOpen}
        dismissible={false}
        onClose={() => setSupportOpen(false)}
        onDraftChange={setDrafted}
        onSent={onMessaged}
      />
    </>
  )
}

export { CompanyInactiveDialogs, IDLE_LIMIT_MS }
