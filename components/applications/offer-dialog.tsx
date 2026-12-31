'use client'

import Image from 'next/image'
import { type ReactElement } from 'react'

import { QuestionDialog, Sentence } from '@/components/contracts/question-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { TextButton } from '@/components/ui'

/**
 * Asked on a move to the Offer stage: send the letter now, or move and send it
 * later (Figma 11311:254788).
 */
function OfferPromptDialog({
  name,
  pending,
  onSend,
  onMoveOnly,
  onClose,
}: {
  name: string
  pending: boolean
  onSend: () => void
  onMoveOnly: () => void
  onClose: () => void
}): ReactElement {
  return (
    <QuestionDialog
      title={`Move ${name} to Offer`}
      icon="briefcase-solid"
      cancel="Move without sending"
      onCancel={onMoveOnly}
      confirm="Send offer letter"
      pending={pending}
      onConfirm={onSend}
      onClose={onClose}
    >
      <Image src="/dashboard/illustration/send-offer.png" alt="" width={71} height={81} />
      <div className="flex flex-col items-start gap-[20px]">
        <Sentence>
          Send {name} the offer now, or move {name} to Offer and send it later from the profile.
        </Sentence>
        {/* No help page yet. */}
        <TextButton
          size="md"
          disabled
          iconRight={<DashboardIcon name="arrow-top-right-on-square-outline" size={11} />}
          iconRightSize={11}
        >
          Sending offers in OpenHR
        </TextButton>
      </div>
    </QuestionDialog>
  )
}

export { OfferPromptDialog }
