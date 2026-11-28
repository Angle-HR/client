'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { MaskIcon } from '@/components/ui/icons'
import { Modal, ModalActions } from '@/components/ui/modal'

export default function ModalDestructive() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="primary" accent="red" size="md" onClick={() => setOpen(true)}>
        Delete selection
      </Button>
      <Modal
        open={open}
        title="Delete selection"
        titleAccent="red"
        icon={<MaskIcon src="/dashboard/icons/trash-solid.svg" size={14} />}
        onClose={() => setOpen(false)}
      >
        <p className="-my-[5px] text-body-s leading-19_5 font-medium text-text-secondary">
          The selected jobs and all their applicants will be deleted permanently. You can&apos;t
          undo this.
        </p>
        <ModalActions>
          <Button variant="primary" accent="default" size="md" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="primary" accent="red" size="md" onClick={() => setOpen(false)}>
            Delete
          </Button>
        </ModalActions>
      </Modal>
    </>
  )
}
