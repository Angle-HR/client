'use client'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Modal, ModalActions } from '@/components/ui'

import type { ReactElement } from 'react'

/** Figma's three questions about a note (12472:132222, 12472:132347): 400px, the red one does it. */
function NoteDialog({
  title,
  text,
  confirm,
  pending = false,
  onConfirm,
  onClose,
}: {
  title: string
  text: string
  confirm: string
  pending?: boolean
  onConfirm: () => void
  onClose: () => void
}): ReactElement {
  return (
    <Modal
      open
      title={title}
      titleAccent="red"
      icon={<DashboardIcon name="trash-solid" size={14} />}
      onClose={onClose}
      gap={28}
    >
      <p className="text-body-s leading-19_5 font-medium text-text-secondary">{text}</p>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" accent="red" size="md" loading={pending} onClick={onConfirm}>
          {confirm}
        </Button>
      </ModalActions>
    </Modal>
  )
}

/** Before leaving a candidate with a note that hasn't been posted. */
function DiscardNoteDialog({
  onDiscard,
  onClose,
}: {
  onDiscard: () => void
  onClose: () => void
}): ReactElement {
  return (
    <NoteDialog
      title="Discard your note?"
      text="It hasn’t been posted."
      confirm="Discard"
      onConfirm={onDiscard}
      onClose={onClose}
    />
  )
}

export { DiscardNoteDialog, NoteDialog }
