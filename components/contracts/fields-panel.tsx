'use client'

import { useState, type PointerEvent, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { IconButton } from '@/components/ui'
import { FIELD, PARTY_FIELDS, PARTY_LABEL } from '@/lib/contracts/fields'

import type { FieldKind, FieldParty } from '@/lib/contracts/contract'

interface FieldsPanelProps {
  open: boolean
  /** Over the contract, not beside it. */
  over: boolean
  /** Nothing to put them on yet. */
  disabled: boolean
  /** The one on its way to the page. */
  held: { party: FieldParty; kind: FieldKind } | null
  onPickUp: (event: PointerEvent<HTMLElement>, party: FieldParty, kind: FieldKind) => void
  onAdd: (party: FieldParty, kind: FieldKind) => void
}

/**
 * The fields to put on the contract, by who fills them in (Figma's Document
 * Fields/sidebar, 11192:98841). It has 16px over it, not Figma's 32px (the
 * user's call, 31 Dec).
 *
 * Not in Figma: it slides out from under the page's right edge, and the
 * contract makes room as it does. A transition, so it turns round where it is
 * when pressed again halfway.
 */
function FieldsPanel({
  open,
  over,
  disabled,
  held,
  onPickUp,
  onAdd,
}: FieldsPanelProps): ReactElement {
  const [closed, setClosed] = useState<Partial<Record<FieldParty, boolean>>>({})
  return (
    <div
      data-open={open}
      inert={!open}
      className={`shrink-0 overflow-hidden transition-[width] ease-drawer motion-reduce:transition-none ${open ? 'w-[251px] duration-300' : 'w-0 duration-200'} ${over ? 'absolute inset-y-0 right-0 z-20' : 'relative'}`}
    >
      <aside
        aria-label="Contract fields"
        className="absolute inset-y-0 left-0 flex w-[251px] flex-col gap-[18px] overflow-y-auto border-l border-border-transparent-light bg-bg-secondary pt-[16px] pb-[32px]"
      >
        {(['candidate', 'company'] as const).map((party) => (
          <section key={party} className="flex flex-col gap-[8px] p-[12px]">
            <button
              type="button"
              aria-expanded={!closed[party]}
              onClick={() => setClosed((current) => ({ ...current, [party]: !current[party] }))}
              className="flex h-[28px] w-fit cursor-pointer items-center gap-[4px] rounded-sm-7 px-[8px] text-text-secondary hover:bg-bg-transparent-light"
            >
              <span className="text-body-xs font-medium">{PARTY_LABEL[party]}</span>
              <span className={`inline-flex ${closed[party] ? '-rotate-90' : ''}`}>
                <DashboardIcon name="chev-down-solid" size={10} />
              </span>
            </button>
            {closed[party] ? null : (
              <ul className="flex flex-col gap-[2px]">
                {PARTY_FIELDS[party].map((kind) => (
                  <PanelItem
                    key={kind}
                    kind={kind}
                    disabled={disabled}
                    held={held?.party === party && held.kind === kind}
                    onPickUp={(event) => onPickUp(event, party, kind)}
                    onAdd={() => onAdd(party, kind)}
                  />
                ))}
              </ul>
            )}
          </section>
        ))}
      </aside>
    </div>
  )
}

/**
 * One field to drag or press (Figma's Document Fields/item, 11192:98428). With
 * the pointer anywhere on its row it has a fill, darker words and a grip beside
 * it. Not in Figma: it stays that way while it's dragged.
 */
function PanelItem({
  kind,
  disabled,
  held,
  onPickUp,
  onAdd,
}: {
  kind: FieldKind
  disabled: boolean
  held: boolean
  onPickUp: (event: PointerEvent<HTMLElement>) => void
  onAdd: () => void
}): ReactElement {
  const { label, icon, auto } = FIELD[kind]
  const look = disabled
    ? 'cursor-default text-text-tertiary'
    : held
      ? 'cursor-grabbing bg-bg-transparent-light text-text-secondary'
      : 'cursor-grab text-text-tertiary group-hover/item:bg-bg-transparent-light group-hover/item:text-text-secondary focus-visible:bg-bg-transparent-light focus-visible:text-text-secondary'
  return (
    <li data-held={held || undefined} className="group/item flex items-center gap-[2px]">
      <button
        type="button"
        disabled={disabled}
        onPointerDown={onPickUp}
        onClick={onAdd}
        className={`flex h-[27px] shrink-0 touch-none items-center gap-[8px] rounded-sm-7 px-[8px] whitespace-nowrap select-none focus-visible:outline-none ${look}`}
      >
        <DashboardIcon name={icon} size={13} />
        <span className="flex items-center gap-[4px]">
          <span className="text-body-s font-medium">{label}</span>
          {auto ? (
            <span className="flex items-center gap-[4px] px-[4px] text-caption-m">
              <span className="font-bold">⋅</span>
              <DashboardIcon name="cube-transparent-solid" size={10} />
              auto-filled
            </span>
          ) : null}
        </span>
      </button>
      {disabled ? null : (
        // For the pointer alone: the keyboard has the item itself, which adds the field.
        <IconButton
          variant="tertiary"
          size="sm"
          aria-hidden="true"
          tabIndex={-1}
          aria-label={`Drag ${label}`}
          icon={<DashboardIcon name="grip-vertical-solid" size={14} />}
          onPointerDown={onPickUp}
          className={`touch-none ${held ? 'cursor-grabbing' : 'cursor-grab opacity-0 group-hover/item:opacity-100'}`}
        />
      )}
    </li>
  )
}

export { FieldsPanel }
