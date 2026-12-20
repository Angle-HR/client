'use client'

// Every group header and row state in Figma (table.figma.ts), each the real
// component pinned to that state: Table/Job-Title per Type, open and
// collapsed, and Table/Jobs-Item per layout, selected or not.
import { Checkbox, RadioButton } from '@/components/ui/selection-controls'
import { TableGroupHeader, TableLeadCell, TableRow, TableTitle } from '@/components/ui/table'
import { TABLE_GROUP_TYPES, type TableGroupType } from '@/components/ui/table/table.figma'

import { StateTable } from './state-table'

const TYPES = Object.keys(TABLE_GROUP_TYPES) as TableGroupType[]
const STATES = ['rest', 'hover'] as const

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="flex w-[300px] flex-col bg-bg-secondary">{children}</div>
}

function GroupHeaderStates() {
  return (
    <StateTable
      columns={['Rest', 'Hover']}
      rows={TYPES.flatMap((type, i) =>
        [false, true].map((collapsed) => ({
          label: `${TABLE_GROUP_TYPES[type].figma}${collapsed ? ' · collapsed' : ''}`,
          divider: i > 0 && !collapsed,
          cells: STATES.map((state) => (
            <Frame key={state}>
              <TableGroupHeader
                type={type}
                count={32}
                collapsed={collapsed}
                state={state}
                onToggle={() => {}}
              />
            </Frame>
          )),
        })),
      )}
      caption={
        <>
          Figma&rsquo;s sample count, 32, shows only while a group is collapsed. Template-Others
          stays on bg/Transparent/lighter when collapsed, as in Figma.
        </>
      }
    />
  )
}

function RowStates() {
  const rows = [false, true].map((selected) => ({
    label: `List · ${selected ? 'selected' : 'not selected'}`,
    cells: STATES.map((state) => (
      <Frame key={state}>
        <TableRow selected={selected} state={state}>
          <TableLeadCell
            selected={selected}
            control={<Checkbox size={11} checked={selected} aria-label="Select" readOnly />}
          >
            <TableTitle>UX Researcher</TableTitle>
          </TableLeadCell>
        </TableRow>
      </Frame>
    )),
  }))
  const short = [false, true].map((selected, i) => ({
    label: `Short · ${selected ? 'selected' : 'not selected'}`,
    divider: i === 0,
    cells: STATES.map((state) => (
      <Frame key={state}>
        <TableRow layout="short" role="presentation" selected={selected} state={state}>
          <TableLeadCell
            as="span"
            selected={selected}
            control={
              <RadioButton
                textPosition="none"
                aria-label="Pick"
                checked={selected}
                readOnly
                name={`docs-short-${state}-${selected}`}
              />
            }
          >
            <TableTitle width="hug">UX Researcher</TableTitle>
          </TableLeadCell>
        </TableRow>
      </Frame>
    )),
  }))
  return (
    <StateTable
      columns={['Rest', 'Hover']}
      rows={[...rows, ...short]}
      caption={<>The checkbox and the radio are hidden until the row is hovered or selected.</>}
    />
  )
}

export { GroupHeaderStates, RowStates }
