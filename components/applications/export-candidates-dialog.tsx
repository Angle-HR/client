'use client'

import { useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Modal, ModalActions, RadioButton } from '@/components/ui'

import type { ExportFormat } from '@/components/jobs/job-modals'

interface ExportCandidatesDialogProps {
  count: number
  stageName: string
  onExport: (format: ExportFormat) => void
  onClose: () => void
}

/**
 * Not in Figma: Export Jobs (ExportJobsModal) for a column of candidates. The
 * column says who, so there's only the format to choose.
 */
function ExportCandidatesDialog({
  count,
  stageName,
  onExport,
  onClose,
}: ExportCandidatesDialogProps): ReactElement {
  const [format, setFormat] = useState<ExportFormat>('csv')
  return (
    <Modal
      open
      title="Export Candidates"
      icon={<DashboardIcon name="arrow-up-tray-solid" size={14} />}
      onClose={onClose}
    >
      <p className="-my-[5px] text-body-s leading-19_5 font-medium text-text-secondary">
        {`${count} candidate${count === 1 ? '' : 's'} in ${stageName}. Includes names, emails, stage, country and dates applied. We keep a record of who exports.`}
      </p>
      <fieldset className="flex flex-col gap-[10px]">
        <legend className="mb-[10px] flex h-[9px] items-center px-[4px] text-body-s leading-none text-text-primary">
          As:
        </legend>
        <RadioButton
          name="export-format"
          label="CSV for Excel, Numbers, or spreadsheets"
          checked={format === 'csv'}
          onChange={() => setFormat('csv')}
        />
        <RadioButton
          name="export-format"
          label="JSON"
          checked={format === 'json'}
          onChange={() => setFormat('json')}
        />
      </fieldset>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" accent="blue" size="md" onClick={() => onExport(format)}>
          Export
        </Button>
      </ModalActions>
    </Modal>
  )
}

export { ExportCandidatesDialog }
export type { ExportCandidatesDialogProps }
