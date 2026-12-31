'use client'

import { type KeyboardEvent, type PointerEvent, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { FIELD, PARTY_LABEL } from '@/lib/contracts/fields'

import type { ContractField, FieldParty } from '@/lib/contracts/contract'

/**
 * A field as the editor draws it (Figma's Document Fields/drag-item and the
 * boxes in 11311:256300): a box with its name in it. Under the pointer,
 * chosen, or with Highlight Fields on, it has a tab with whose it is, a grip,
 * Duplicate and Delete, and a handle to resize it.
 */

const REST: Record<FieldParty, string> = {
  company: 'border-border-document-rest-company',
  candidate: 'border-border-document-rest-candidate',
}
const HOVER: Record<FieldParty, string> = {
  company: 'border-border-document-hover-company',
  candidate: 'border-border-document-hover-candidate',
}
const CHOSEN: Record<FieldParty, string> = {
  company: 'border-border-document-click-company',
  candidate: 'border-border-document-click-candidate',
}
const TAB: Record<FieldParty, string> = {
  company: 'bg-bg-document-company',
  candidate: 'bg-bg-document-candidate',
}
const DOT: Record<FieldParty, string> = {
  company: 'bg-bg-document-icon-company',
  candidate: 'bg-bg-document-icon-candidate',
}

/** What it says: who fills in an auto-filled one is known already, but for the day they sign. */
function fieldText(field: ContractField, names: Record<FieldParty, string>, company: string) {
  switch (field.kind) {
    case 'signature':
      return 'Signature'
    case 'date':
      return 'DD / MM / YYYY'
    case 'text':
      return 'Text'
    case 'date_signed':
      return 'Date signed…'
    case 'full_name':
      return names[field.party] || 'Full name'
    case 'company':
      return company || 'Company'
    case 'checkbox':
      return ''
  }
}

/** The box's insides, shared with the one that follows the pointer from the panel. */
function FieldFace({ field, text }: { field: ContractField; text: string }): ReactElement {
  if (field.kind === 'checkbox') return <></>
  const { auto } = FIELD[field.kind]
  const known = auto && field.kind !== 'date_signed'
  return (
    <span className="flex min-w-0 items-center gap-[2px] px-[7px]">
      {field.kind === 'signature' ? (
        <span className="inline-flex shrink-0 text-text-tertiary">
          <DashboardIcon name="signature-solid" size={15} />
        </span>
      ) : auto ? (
        <span className="inline-flex shrink-0 text-text-tertiary">
          <DashboardIcon name="cube-transparent-solid" size={10} />
        </span>
      ) : null}
      <span
        className={`truncate font-medium ${field.kind === 'signature' ? 'text-caption-s' : 'text-body-s'} ${known ? 'text-text-primary' : 'text-text-tertiary'}`}
      >
        {text}
      </span>
    </span>
  )
}

interface FieldBoxProps {
  field: ContractField
  text: string
  chosen: boolean
  /** Highlight Fields: every field as if the pointer were on it. */
  highlighted: boolean
  onChoose: () => void
  onDrag: (event: PointerEvent<HTMLElement>) => void
  onResize: (event: PointerEvent<HTMLElement>) => void
  onKey: (event: KeyboardEvent<HTMLElement>) => void
  onDuplicate: () => void
  onDelete: () => void
}

function FieldBox({
  field,
  text,
  chosen,
  highlighted,
  onChoose,
  onDrag,
  onResize,
  onKey,
  onDuplicate,
  onDelete,
}: FieldBoxProps): ReactElement {
  const { party, kind } = field
  const open = chosen || highlighted
  const name = `${PARTY_LABEL[party]} ${FIELD[kind].label.toLowerCase()}`
  const shown = open
    ? 'opacity-100'
    : 'pointer-events-none opacity-0 group-hover/field:pointer-events-auto group-hover/field:opacity-100 group-focus-within/field:pointer-events-auto group-focus-within/field:opacity-100'
  const action =
    'inline-flex size-[16px] cursor-pointer items-center justify-center rounded-xs-4 hover:bg-bg-transparent-medium'
  return (
    <div
      data-field={field.id}
      style={{ left: field.x, top: field.y, width: field.width, height: field.height }}
      className={`group/field absolute ${open ? 'z-10' : 'hover:z-10'}`}
    >
      <div
        onPointerDown={onDrag}
        className={`absolute bottom-full left-0 flex h-[18px] w-max cursor-grab touch-none items-center gap-[2px] rounded-t-[5px] pr-[2px] pl-[1px] select-none ${TAB[party]} ${shown}`}
      >
        <span aria-hidden="true" className="inline-flex text-text-secondary">
          <DashboardIcon name="grip-vertical-solid" size={15} />
        </span>
        <span
          className={`text-caption-s font-semibold ${chosen ? 'text-text-secondary' : 'text-text-primary'}`}
        >
          {PARTY_LABEL[party]}
        </span>
        <button
          type="button"
          aria-label={`Duplicate ${name}`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onDuplicate}
          className={`${action} text-text-secondary`}
        >
          <DashboardIcon name="document-duplicate-solid" size={10} />
        </button>
        <button
          type="button"
          aria-label={`Delete ${name}`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onDelete}
          className={`${action} text-text-error`}
        >
          <DashboardIcon name="trash-solid" size={10} />
        </button>
      </div>
      <button
        type="button"
        aria-label={`${name} field`}
        aria-pressed={chosen}
        onPointerDown={onDrag}
        onClick={onChoose}
        onFocus={onChoose}
        onKeyDown={onKey}
        className={`flex size-full cursor-grab touch-none items-center overflow-hidden border select-none focus-visible:outline-none ${
          chosen
            ? `bg-bg-secondary ${CHOSEN[party]}`
            : highlighted
              ? `bg-bg-secondary ${HOVER[party]}`
              : `rounded-xs-4 bg-bg-primary group-hover/field:rounded-none group-hover/field:bg-bg-secondary ${REST[party]}`
        }`}
      >
        <FieldFace field={field} text={text} />
      </button>
      <span
        aria-hidden="true"
        onPointerDown={onResize}
        className={`absolute -right-[4px] -bottom-[4px] flex size-[8px] cursor-nwse-resize touch-none items-center justify-center rounded-full border-[0.5px] bg-bg-secondary ${HOVER[party]} ${shown}`}
      >
        <span className={`size-[4px] rounded-full ${DOT[party]}`} />
      </span>
    </div>
  )
}

/** The field in the hand, on its way from the panel to the page. */
function FieldGhost({ field, text }: { field: ContractField; text: string }): ReactElement {
  return (
    <div
      style={{ width: field.width, height: field.height }}
      className={`flex items-center overflow-hidden border bg-bg-secondary ${CHOSEN[field.party]}`}
    >
      <FieldFace field={field} text={text} />
    </div>
  )
}

export { FieldBox, FieldGhost, fieldText }
