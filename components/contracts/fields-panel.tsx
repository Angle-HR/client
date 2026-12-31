'use client'

import { useState, type PointerEvent, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { FIELD, PARTY_FIELDS, PARTY_LABEL } from '@/lib/contracts/fields'

import type { FieldKind, FieldParty } from '@/lib/contracts/contract'

interface FieldsPanelProps {
  /** Nothing to put them on yet. */
  disabled: boolean
  onPickUp: (event: PointerEvent<HTMLElement>, party: FieldParty, kind: FieldKind) => void
  onAdd: (party: FieldParty, kind: FieldKind) => void
}

/** The fields to put on the contract, by who fills them in (Figma's Document Fields/sidebar, 11192:98841). */
function FieldsPanel({ disabled, onPickUp, onAdd }: FieldsPanelProps): ReactElement {
  const [closed, setClosed] = useState<Partial<Record<FieldParty, boolean>>>({})
  return (
    <aside
      aria-label="Contract fields"
      className="flex w-[251px] shrink-0 flex-col gap-[18px] overflow-y-auto border-l border-border-transparent-light bg-bg-secondary py-[32px]"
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
              {PARTY_FIELDS[party].map((kind) => {
                const { label, icon, auto } = FIELD[kind]
                return (
                  <li key={kind} className="flex">
                    <button
                      type="button"
                      disabled={disabled}
                      onPointerDown={(event) => onPickUp(event, party, kind)}
                      onClick={() => onAdd(party, kind)}
                      className="flex h-[27px] cursor-grab touch-none items-center gap-[8px] rounded-sm-7 px-[8px] text-text-tertiary select-none enabled:hover:bg-bg-transparent-light enabled:hover:text-text-secondary disabled:cursor-default"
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
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ))}
    </aside>
  )
}

export { FieldsPanel }
