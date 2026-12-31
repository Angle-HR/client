'use client'

import { useId, useState, type FormEvent, type ReactElement } from 'react'

import { PhoneField } from '@/components/careers/phone-field'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Modal, ModalActions, TextInput } from '@/components/ui'
import { HelperText } from '@/components/ui/input/helper-text'
import { LabelWrapper } from '@/components/ui/input/label-wrapper'
import { contactFromAnswers } from '@/lib/applications/contact'
import { isValidEmail, isValidPhone } from '@/lib/careers/application'
import { useEditApplication } from '@/lib/mutations'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { ApplicantDetail, CandidateFields } from '@/lib/applications/api'

/**
 * Not in Figma: the name, email and phone they applied with, to put a typo
 * right. Their answers and CV stay as they sent them. Save is never greyed
 * out: it says what's wrong.
 */
function EditCandidateDialog({
  jobId,
  detail,
  onClose,
  onToast,
  onError,
}: {
  jobId: string
  detail: ApplicantDetail
  onClose: () => void
  onToast: (toast: Omit<JobToastState, 'id'>) => void
  onError: (cause: unknown) => void
}): ReactElement {
  const id = useId()
  const edit = useEditApplication(jobId, detail.id)
  const [before] = useState<CandidateFields>(() => ({
    name: detail.name,
    email: detail.email,
    phone: contactFromAnswers(detail.answers).phone,
  }))
  const [fields, setFields] = useState(before)
  const [tried, setTried] = useState(false)
  const next = { name: fields.name.trim(), email: fields.email.trim(), phone: fields.phone.trim() }
  const errors = {
    name: next.name ? '' : 'Enter their name.',
    email: isValidEmail(next.email) ? '' : 'Enter a valid email address.',
    // One they applied with is theirs, however it's written.
    phone:
      !next.phone || next.phone === before.phone || isValidPhone(next.phone)
        ? ''
        : 'Enter a valid phone number.',
  }

  function change(key: keyof CandidateFields, value: string): void {
    setFields((current) => ({ ...current, [key]: value }))
  }

  function save(event: FormEvent): void {
    event.preventDefault()
    if (edit.isPending) return
    setTried(true)
    if (errors.name || errors.email || errors.phone) return
    if (next.name === before.name && next.email === before.email && next.phone === before.phone)
      return onClose()
    edit.mutate(next, {
      onSuccess: () => {
        onToast({
          kind: 'done',
          message: 'Candidate updated',
          onUndo: () => edit.mutate(before, { onError }),
        })
        onClose()
      },
      onError,
    })
  }

  const phoneError = tried ? errors.phone : ''
  return (
    <Modal
      open
      title="Edit candidate"
      icon={<DashboardIcon name="pencil-solid" size={14} />}
      onClose={onClose}
    >
      <form noValidate onSubmit={save} className="flex flex-col gap-[28px]">
        {/* 16px between fields, as in the verification dialog; the modal's 28px before the buttons. */}
        <div className="flex flex-col gap-[16px]">
          <TextInput
            label="Name"
            showHelper={false}
            autoComplete="off"
            value={fields.name}
            errorText={(tried && errors.name) || undefined}
            onChange={(event) => change('name', event.target.value)}
          />
          <TextInput
            label="Email"
            type="email"
            showHelper={false}
            autoComplete="off"
            value={fields.email}
            errorText={(tried && errors.email) || undefined}
            onChange={(event) => change('email', event.target.value)}
          />
          <div className="flex flex-col gap-6">
            <LabelWrapper label="Phone number" htmlFor={`${id}-phone`} />
            <PhoneField
              id={`${id}-phone`}
              label="Phone number"
              aria-label="Phone number"
              autoComplete="off"
              placeholder="Phone number"
              defaultCountry={detail.country}
              value={fields.phone}
              invalid={phoneError !== ''}
              aria-describedby={phoneError ? `${id}-phone-error` : undefined}
              onChange={(value) => change('phone', value)}
            />
            {phoneError ? (
              <HelperText id={`${id}-phone-error`} state="error">
                {phoneError}
              </HelperText>
            ) : null}
          </div>
        </div>
        <ModalActions>
          <Button variant="primary" accent="default" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" accent="blue" size="md" loading={edit.isPending}>
            Save changes
          </Button>
        </ModalActions>
      </form>
    </Modal>
  )
}

export { EditCandidateDialog }
