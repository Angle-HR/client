'use client'

import { type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { FIELD } from '@/lib/contracts/fields'

import type { ContractField, FieldParty } from '@/lib/contracts/contract'

/** A date as the document shows it: `14 / 11 / 2026`. */
function dayText(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split('-')
  return year && month && day ? `${day} / ${month} / ${year}` : ''
}

interface AnswerFieldProps {
  field: ContractField
  /** What is in it: words, a date, `true`, or a signature's image. */
  value: string
  /** Who signs for each side, for the fields that fill themselves in. */
  names: Record<FieldParty, string>
  company: string
  /** The day this side signed, or today for the one signing. */
  signedOn: string
  /** Given to the one filling it in; otherwise it is only shown. */
  onChange?: (value: string) => void
  onSign?: () => void
  missing?: boolean
}

/** The words of a field that nobody fills in. */
function autoText({ field, names, company, signedOn }: AnswerFieldProps): string {
  if (field.kind === 'full_name') return names[field.party]
  if (field.kind === 'company') return company
  return dayText(signedOn)
}

/** What is missing, beside the field (Figma 11311:258346). */
const MISSING: Partial<Record<ContractField['kind'], string>> = {
  signature: 'Add a signature',
  text: 'Enter a Text',
  date: 'Enter a date',
  checkbox: 'Tick this box',
}

/**
 * A field on the contract as its reader sees it: filled in, empty, or theirs to
 * fill (Figma's candidate view, 11311:258346 on). The editor's own boxes are in
 * field-box.tsx.
 */
function AnswerField(props: AnswerFieldProps): ReactElement | null {
  const { field, value, onChange, onSign, missing = false } = props
  const place = { left: field.x, top: field.y, width: field.width, height: field.height }
  const label = FIELD[field.kind].label

  if (FIELD[field.kind].auto) {
    return (
      <span
        data-field={field.id}
        style={place}
        className="absolute flex items-center truncate text-body-s font-medium text-text-primary"
      >
        {autoText(props)}
      </span>
    )
  }

  const tab = missing ? (
    <span
      id={`${field.id}-missing`}
      // Figma hangs it over the field's top edge, where it hides the contract's own label.
      className="absolute top-0 left-full ml-[6px] flex h-full items-center text-caption-s font-medium whitespace-nowrap text-text-error"
    >
      {MISSING[field.kind]}
    </span>
  ) : null
  const described = missing ? `${field.id}-missing` : undefined
  const edge = missing
    ? 'border-border-red-accent bg-bg-secondary'
    : value
      ? 'border-border-document-rest-company bg-bg-secondary'
      : 'border-border-blue-accent bg-bg-secondary'

  if (field.kind === 'signature') {
    if (value) {
      // eslint-disable-next-line @next/next/no-img-element -- a data URL drawn by the signer
      const drawn = (
        <img
          src={value}
          alt={`${props.names[field.party]}’s signature`}
          className="size-full object-contain object-left dark:invert"
        />
      )
      const at = { ...place, height: Math.max(field.height, 42), top: field.y }
      return onSign ? (
        <button
          type="button"
          data-field={field.id}
          aria-label="Change your signature"
          style={at}
          onClick={onSign}
          className="absolute cursor-pointer border border-border-document-rest-company hover:border-border-blue-accent"
        >
          {drawn}
        </button>
      ) : (
        <span data-field={field.id} style={at} className="absolute">
          {drawn}
        </span>
      )
    }
    if (!onSign) return null
    return (
      <span data-field={field.id} style={{ left: field.x, top: field.y }} className="absolute">
        {tab}
        <button
          type="button"
          aria-describedby={described}
          onClick={onSign}
          className={`flex h-[42px] w-[56px] cursor-pointer flex-col items-center justify-center gap-[2px] rounded-xs-2 border ${missing ? 'border-border-red-accent bg-bg-danger text-text-error' : 'border-border-transparent-medium bg-bg-btn-blue-pri-rest text-text-btn-blue-primary hover:bg-bg-btn-blue-pri-hover'}`}
        >
          <span className="text-caption-s font-medium">Sign</span>
          <DashboardIcon name="pencil-edit-solid" size={15} />
        </button>
      </span>
    )
  }

  if (field.kind === 'checkbox') {
    return (
      <span
        data-field={field.id}
        style={place}
        className={`absolute flex items-center justify-center rounded-xs-4 ${value && !onChange ? '' : `border ${value ? 'border-transparent' : edge}`}`}
      >
        {tab}
        {onChange ? (
          <input
            type="checkbox"
            aria-label={label}
            aria-describedby={described}
            checked={value === 'true'}
            onChange={(event) => onChange(event.target.checked ? 'true' : '')}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        ) : null}
        {value === 'true' ? (
          <span className="pointer-events-none inline-flex text-text-primary">
            <DashboardIcon name="check-solid" size={16} />
          </span>
        ) : null}
      </span>
    )
  }

  if (!onChange) {
    return (
      <span
        data-field={field.id}
        style={place}
        className="absolute flex items-center truncate text-body-s font-medium text-text-primary"
      >
        {field.kind === 'date' ? dayText(value) : value}
      </span>
    )
  }
  return (
    <span data-field={field.id} style={place} className="absolute">
      {tab}
      <input
        type={field.kind === 'date' ? 'date' : 'text'}
        aria-label={label}
        aria-invalid={missing}
        aria-describedby={described}
        placeholder="Text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`size-full rounded-xs-2 border dark:[color-scheme:dark] px-[6px] text-body-s font-medium text-text-primary outline-none placeholder:text-text-tertiary focus:border-border-blue-accent ${edge}`}
      />
    </span>
  )
}

export { AnswerField, dayText }
