'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { MaskIcon } from '@/components/ui/icons'
import { Modal, ModalActions } from '@/components/ui/modal'

export default function ModalOverview() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="primary" accent="default" size="md" onClick={() => setOpen(true)}>
        Move to draft
      </Button>
      <Modal
        open={open}
        title="Move to draft"
        icon={<MaskIcon src="/dashboard/icons/viewfinder-circle-solid.svg" size={14} />}
        onClose={() => setOpen(false)}
      >
        <p className="-my-[5px] text-body-s leading-19_5 font-medium text-text-secondary">
          The job listing will be unpublished from job boards and moved to draft immediately.
        </p>
        <ModalActions>
          <Button variant="primary" accent="default" size="md" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="primary" accent="blue" size="md" onClick={() => setOpen(false)}>
            Draft
          </Button>
        </ModalActions>
      </Modal>
    </>
  )
}
