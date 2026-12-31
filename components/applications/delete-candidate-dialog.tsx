import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Modal, ModalActions } from '@/components/ui'

import type { ReactElement } from 'react'

/**
 * Not in Figma: Delete selection (DeleteJobsModal) for one candidate. Undo is
 * on the toast after it, as for every change to a candidate.
 */
function DeleteCandidateDialog({
  name,
  canDisqualify,
  pending,
  onConfirm,
  onClose,
}: {
  name: string
  /** They can still be disqualified, so say that's how to turn someone down. */
  canDisqualify: boolean
  pending: boolean
  onConfirm: () => void
  onClose: () => void
}): ReactElement {
  return (
    <Modal
      open
      title="Delete candidate"
      titleAccent="red"
      icon={<DashboardIcon name="trash-solid" size={14} />}
      onClose={onClose}
    >
      <p className="-my-[5px] text-body-s leading-19_5 font-medium wrap-anywhere text-text-secondary">
        {`Delete ${name}? Their application, CV, notes and emails are removed from this job.`}
        {canDisqualify ? ' To reject them, use Disqualify instead.' : null}
      </p>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" accent="red" size="md" loading={pending} onClick={onConfirm}>
          Delete
        </Button>
      </ModalActions>
    </Modal>
  )
}

export { DeleteCandidateDialog }
