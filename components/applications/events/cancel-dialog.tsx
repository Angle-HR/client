'use client'

import { useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Modal, ModalActions, Textarea } from '@/components/ui'

const TEXT = {
  event: {
    title: 'Cancel Event?',
    text: 'Are you sure you want to cancel this event? You can always reschedule it if needed.',
    confirm: 'Cancel event',
  },
  link: {
    title: 'Cancel Link?',
    text: 'Are you sure you want to cancel this link? Candidate will not be able to use this link',
    confirm: 'Cancel link',
  },
}

/** Before an event or a booking link is cancelled (Figma 12289:177430). */
function CancelDialog({
  what,
  to,
  pending,
  onConfirm,
  onClose,
}: {
  what: keyof typeof TEXT
  /** Who the reason goes to: the candidate's first name, or the attendees. */
  to: string
  pending: boolean
  onConfirm: (reason: string) => void
  onClose: () => void
}): ReactElement {
  const [reason, setReason] = useState('')
  const { title, text, confirm } = TEXT[what]
  return (
    <Modal
      open
      title={title}
      titleAccent="red"
      icon={<DashboardIcon name="x-circle-solid" size={14} />}
      onClose={onClose}
    >
      <p className="text-body-s leading-19_5 font-medium text-text-secondary">{text}</p>
      <Textarea
        label={`Reason (optional, sent to ${to})`}
        placeholder="Add a short note"
        showHelper={false}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Keep
        </Button>
        <Button
          variant="primary"
          accent="red"
          size="md"
          loading={pending}
          onClick={() => onConfirm(reason.trim())}
        >
          {confirm}
        </Button>
      </ModalActions>
    </Modal>
  )
}

export { CancelDialog }
