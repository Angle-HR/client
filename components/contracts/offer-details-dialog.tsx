'use client'

import { useState, type ReactElement, type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  Avatar,
  BannerInfo,
  Button,
  DateInput,
  Divider,
  InputSelection,
  LabelButton,
  LabelWrapper,
  Modal,
  ModalActions,
  TextInput,
  getInitials,
} from '@/components/ui'
import { dateText, datePartsOf, isoDate } from '@/lib/careers/application'
import {
  CONTRACT_TYPES,
  PAY_TYPES,
  fromOfferDetails,
  payText,
  type Contract,
  type OfferDetails,
} from '@/lib/contracts/contract'
import { formatDateTime } from '@/lib/dates'
import { apiMessage } from '@/lib/jobs/api'
import { CURRENCY_OPTIONS, formatAmount } from '@/lib/jobs/draft'
import { useContractChange } from '@/lib/mutations'
import { useDepartments, useHiringCatalog, useJob } from '@/lib/queries'
import { requests } from '@/lib/requests'

/** Figma's helper: letters, numbers and the marks a job title has, 70 at most. */
const TITLE = /^[\p{L}\p{M}\p{N} .,&()/+'’–-]{1,70}$/u

const one = (value: string | string[]): string => (Array.isArray(value) ? (value[0] ?? '') : value)

interface OfferDetailsDialogProps {
  jobId: string
  appId: string
  candidateName: string
  appliedAt: string
  onClose: () => void
  /** The new contract, a draft with nothing in it yet. */
  onCreated: (contract: Contract) => void
}

/** The offer's terms, asked for before its contract is written (Figma 11311:255043). */
function OfferDetailsDialog({
  jobId,
  appId,
  candidateName,
  appliedAt,
  onClose,
  onCreated,
}: OfferDetailsDialogProps): ReactElement {
  const job = useJob(jobId).data
  const departments = useDepartments().data
  const currencies = useHiringCatalog().data?.currencies ?? []
  const change = useContractChange(jobId, appId)
  const [typed, setTyped] = useState<Partial<OfferDetails>>({})
  const [tried, setTried] = useState(false)

  // The job's own title and team until something else is put in.
  const details: OfferDetails = {
    jobTitle: job?.title ?? '',
    department: job?.department_name ?? '',
    contractType: 'full_time',
    startDate: '',
    endDate: '',
    payType: 'annually',
    amount: '',
    currency: '',
    ...typed,
  }
  const set = (next: Partial<OfferDetails>): void =>
    setTyped((current) => ({ ...current, ...next }))

  const teams = [
    ...new Set([
      ...(departments ?? []).flatMap((team) => (team.name ? [team.name] : [])),
      ...(details.department ? [details.department] : []),
    ]),
  ]
  const start = isoDate(details.startDate)
  const end = isoDate(details.endDate)

  // Not in Figma: its errors.
  const errors = {
    jobTitle: TITLE.test(details.jobTitle.trim()) ? '' : 'Enter a job title without symbols',
    startDate: start ? '' : 'Enter a start date',
    endDate:
      details.endDate && !end
        ? 'Enter a full date'
        : start && end && end < start
          ? 'It has to be after the start date'
          : '',
    amount: details.amount ? '' : 'Enter the pay',
    currency: details.currency ? '' : 'Select a currency',
  }
  const shown = (error: string): string | undefined => (tried && error ? error : undefined)

  function create(): void {
    setTried(true)
    if (Object.values(errors).some(Boolean)) return
    const terms = {
      ...details,
      jobTitle: details.jobTitle.trim(),
      startDate: start ?? '',
      endDate: end ?? '',
    }
    change.mutate(
      () =>
        requests.createContract(jobId, appId, {
          title: terms.jobTitle,
          compensation: payText(terms),
          start_date: terms.startDate,
          details: fromOfferDetails(terms),
        }),
      { onSuccess: onCreated },
    )
  }

  return (
    <Modal
      open
      width={661}
      gap={32}
      title="Offer details"
      icon={<DashboardIcon name="briefcase-solid" size={14} />}
      onClose={onClose}
    >
      <div className="-mx-[18px] flex max-h-[calc(100dvh-220px)] flex-col gap-[32px] overflow-y-auto px-[18px]">
        <div className="flex items-center gap-[10px]">
          <Avatar
            size={32}
            type="initials"
            colour="green"
            text={getInitials(candidateName || '?')}
          />
          <div className="flex min-w-0 flex-col gap-[4px]">
            <p className="truncate text-[15.9px] leading-[1.4] font-semibold text-text-primary">
              {candidateName}
            </p>
            {appliedAt ? (
              <p className="flex items-center gap-[4px] text-caption-m text-text-secondary">
                <DashboardIcon name="clock-solid" size={10} />
                Applied {formatDateTime(appliedAt)}
              </p>
            ) : null}
          </div>
        </div>
        <Divider width="hairline" />
        <Section title="Offer details">
          <TextInput
            label="Job title"
            value={details.jobTitle}
            onChange={(event) => set({ jobTitle: event.target.value })}
            showHelper
            helperText="No special characters, 70 characters max."
            errorText={shown(errors.jobTitle)}
          />
          <Pair>
            <InputSelection
              label="Team/Department"
              placeholder="Select a team"
              options={teams.map((team) => ({ value: team, label: team }))}
              value={details.department}
              onChange={(value) => set({ department: one(value) })}
            />
            <Choices
              label="Contract type"
              options={CONTRACT_TYPES}
              value={details.contractType}
              onChange={(contractType) => set({ contractType })}
            />
          </Pair>
          <Pair>
            <DateInput
              label="Start date"
              value={datePartsOf(details.startDate)}
              onChange={(value) => set({ startDate: dateText(value) })}
              errorText={shown(errors.startDate)}
            />
            <DateInput
              label="End date (optional)"
              value={datePartsOf(details.endDate)}
              onChange={(value) => set({ endDate: dateText(value) })}
              errorText={shown(errors.endDate)}
            />
          </Pair>
        </Section>
        <Divider width="hairline" />
        <Section title="Compensation">
          <Choices
            label="Pay type"
            options={PAY_TYPES}
            value={details.payType}
            onChange={(payType) => set({ payType })}
          />
          <Pair>
            <TextInput
              label="Candidate Compensation"
              placeholder="0"
              value={details.amount}
              onChange={(event) => set({ amount: formatAmount(event.target.value) })}
              errorText={shown(errors.amount)}
            />
            <InputSelection
              label="Currency"
              placeholder="Select Currency"
              searchable
              options={currencies.map(
                (code) =>
                  CURRENCY_OPTIONS.find((option) => option.value === code) ?? {
                    value: code,
                    label: code,
                  },
              )}
              value={details.currency}
              onChange={(value) => set({ currency: one(value) })}
              errorText={shown(errors.currency)}
            />
          </Pair>
        </Section>
        <BannerInfo
          title="NB: Offers can be edited and resent"
          body="Candidates can accept or decline offers in OpenHR. Until an offer is accepted, you can edit and resend it."
        />
        {change.error ? (
          <p role="alert" className="text-body-s text-text-error">
            {apiMessage(change.error, 'The offer could not be made. Try again.')}
          </p>
        ) : null}
      </div>
      <div className="flex justify-end">
        <ModalActions>
          <Button variant="primary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            accent="blue"
            size="md"
            loading={change.isPending}
            onClick={create}
          >
            Create contract
          </Button>
        </ModalActions>
      </div>
    </Modal>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <section className="flex flex-col gap-[24px]">
      <h3 className="text-caption-s leading-none font-semibold text-text-secondary uppercase">
        {title}
      </h3>
      {children}
    </section>
  )
}

/** Two fields side by side, or one over the other where there's no room. */
function Pair({ children }: { children: ReactNode }): ReactElement {
  return <div className="flex flex-wrap gap-[24px] *:min-w-[220px] *:flex-1">{children}</div>
}

function Choices<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: ReadonlyArray<{ value: Value; label: string }>
  value: Value
  onChange: (value: Value) => void
}): ReactElement {
  return (
    <div className="flex flex-col gap-[8px]">
      <LabelWrapper label={label} />
      <div role="group" aria-label={label} className="flex flex-wrap gap-[6px]">
        {options.map((option) => (
          <LabelButton
            key={option.value}
            selected={option.value === value}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </LabelButton>
        ))}
      </div>
    </div>
  )
}

export { OfferDetailsDialog }
