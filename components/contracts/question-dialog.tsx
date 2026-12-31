'use client'

import { type ReactElement, type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Modal, ModalActions } from '@/components/ui'

interface QuestionDialogProps {
  title: string
  icon?: string
  children: ReactNode
  cancel?: string
  /** What the grey button does, when it's more than closing. */
  onCancel?: () => void
  confirm: string
  danger?: boolean
  pending?: boolean
  disabled?: boolean
  width?: 400 | 500
  /** What went wrong with the last try. */
  error?: string
  onConfirm: () => void
  onClose: () => void
}

/** The contract page's small dialogs: a sentence or a field, and two buttons (Figma 11311:255681). */
function QuestionDialog({
  title,
  icon,
  children,
  cancel = 'Cancel',
  onCancel,
  confirm,
  danger = false,
  pending = false,
  disabled = false,
  width = 400,
  error,
  onConfirm,
  onClose,
}: QuestionDialogProps): ReactElement {
  return (
    <Modal
      open
      width={width}
      gap={28}
      title={title}
      icon={icon ? <DashboardIcon name={icon} size={14} /> : undefined}
      onClose={onClose}
    >
      {typeof children === 'string' ? <Sentence>{children}</Sentence> : children}
      {error ? (
        <p role="alert" className="text-body-s text-text-error">
          {error}
        </p>
      ) : null}
      <ModalActions>
        <Button variant="primary" size="md" disabled={pending} onClick={onCancel ?? onClose}>
          {cancel}
        </Button>
        <Button
          variant="primary"
          accent={danger ? 'red' : 'blue'}
          size="md"
          loading={pending}
          disabled={disabled}
          onClick={onConfirm}
        >
          {confirm}
        </Button>
      </ModalActions>
    </Modal>
  )
}

function Sentence({ children }: { children: ReactNode }): ReactElement {
  return (
    <p className="text-body-s leading-19_5 font-medium text-trim-cap-lines text-text-secondary">
      {children}
    </p>
  )
}

export { QuestionDialog, Sentence }
