'use client'

import { type KeyboardEvent, type PointerEvent, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { FIELD, PARTY_LABEL } from '@/lib/contracts/fields'

import type { ContractField, FieldParty } from '@/lib/contracts/contract'

/**
 * A field as the editor draws it (Figma's Document Fields/inputs, 11179:128449,
 * and drag-item, 11158:110837): a box with its name in it. Under the pointer,
 * chosen, or with Highlight Fields on, it has a tab with whose it is, a grip,
 * Duplicate and Delete, and a handle to resize it. A checkbox has no handle,
 * and Figma has none chosen, so that one's line is as the others'.
 */

const REST: Record<FieldParty, string> = {
  company: 'border-border-document-rest-company',
  candidate: 'border-border-document-rest-candidate',
}
const HOVER: Record<FieldParty, string> = {
  company: 'border-border-document-hover-company',
  candidate: 'border-border-document-hover-candidate',
}
const HOVER_LINE: Record<FieldParty, string> = {
  company: 'group-hover/field:border-border-document-hover-company',
  candidate: 'group-hover/field:border-border-document-hover-candidate',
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

/** The handle's line: Figma darkens it under the pointer, and on the company's chosen field. */
const HANDLE: Record<FieldParty, string> = {
  company: 'border-border-document-hover-company hover:border-bg-document-icon-company',
  candidate: 'border-border-document-hover-candidate hover:border-bg-document-icon-candidate',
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
  if (field.kind === 'checkbox')
    return (
      <span className="m-auto size-[14px] shrink-0 rounded-[5px] border border-border-selection-controls-rest" />
    )
  const { auto } = FIELD[field.kind]
  const known = auto && field.kind !== 'date_signed'
  return (
    // 7px on the right, not Figma's 8: “Date signed…” is a hair wider here than there.
    <span className="flex min-w-0 items-center gap-[2px] pr-[7px] pl-[8px]">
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
    'inline-flex size-[16px] cursor-pointer items-center justify-center rounded-xs-4 transition-colors duration-100 ease-figma-in hover:bg-bg-transparent-medium'
  // The box meets its tab at the corners the tab covers.
  const corners =
    kind === 'checkbox'
      ? open
        ? 'rounded-b-xs-4'
        : 'rounded-xs-4 group-hover/field:rounded-t-none'
      : open
        ? 'rounded-xs-4 rounded-tl-none'
        : 'rounded-xs-4 group-hover/field:rounded-tl-none'
  // Figma leaves the company's checkbox as it is at rest.
  const still = kind === 'checkbox' && party === 'company'
  return (
    <div
      data-field={field.id}
      style={{ left: field.x, top: field.y, width: field.width, height: field.height }}
      className={`group/field absolute ${open ? 'z-10' : 'hover:z-10'}`}
    >
      <div
        onPointerDown={onDrag}
        className={`absolute bottom-full left-0 flex h-[18px] w-max cursor-grab touch-none items-center pr-[1px] pl-[2px] select-none ${kind === 'checkbox' ? 'rounded-[5px] rounded-bl-none' : 'rounded-t-[5px]'} ${TAB[party]} ${shown}`}
      >
        <span
          aria-hidden="true"
          className="inline-flex size-[15px] items-center justify-center text-text-secondary"
        >
          <DashboardIcon name="grip-vertical-solid" size={10} />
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
          <DashboardIcon name="clipboard-document-solid" size={10} />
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
            : still
              ? `bg-bg-primary ${REST[party]}`
              : highlighted
                ? `bg-bg-secondary ${HOVER[party]}`
                : `bg-bg-primary group-hover/field:bg-bg-secondary ${REST[party]} ${HOVER_LINE[party]}`
        } ${corners}`}
      >
        <FieldFace field={field} text={text} />
      </button>
      {kind === 'checkbox' ? null : (
        <span
          aria-hidden="true"
          onPointerDown={onResize}
          className={`absolute -right-[3.5px] -bottom-[3.5px] flex size-[8px] cursor-nwse-resize touch-none items-center justify-center rounded-full border-[0.5px] bg-bg-secondary shadow-[0_2px_4px_0_rgb(0_0_0/0.08),0_0_4px_0_rgb(0_0_0/0.02)] ${chosen && party === 'company' ? 'border-bg-document-icon-company' : HANDLE[party]} ${shown}`}
        >
          <span className={`size-[4px] rounded-full ${DOT[party]}`} />
        </span>
      )}
    </div>
  )
}

/** The field in the hand, on its way from the panel to the page. */
function FieldGhost({ field, text }: { field: ContractField; text: string }): ReactElement {
  return (
    <div
      style={{ width: field.width, height: field.height }}
      className={`flex items-center overflow-hidden rounded-xs-4 border bg-bg-secondary ${CHOSEN[field.party]}`}
    >
      <FieldFace field={field} text={text} />
    </div>
  )
}

export { FieldBox, FieldGhost, fieldText }
