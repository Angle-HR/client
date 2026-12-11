'use client'

import { useState } from 'react'

import { Checkbox } from '@/components/ui/selection-controls'
import {
  TABLE_COLUMNS,
  Table,
  TableActionCell,
  TableCell,
  TableColumnLabels,
  TableGroup,
  TableGroupHeader,
  TableLeadCell,
  TableMoreButton,
  TableRow,
  TableTitle,
} from '@/components/ui/table'

// The parts on their own: one group, its header carrying the column labels,
// and rows with text cells. Columns come from TABLE_COLUMNS so the labels and
// the cells line up.
const ROWS = [
  { id: 'a', title: 'UX Researcher', location: 'CA · On-site', total: 24, fresh: 8 },
  { id: 'b', title: 'Data Analyst', location: 'Ireland · Remote', total: 29, fresh: 4 },
]
const [, location, total, fresh] = TABLE_COLUMNS.jobs
const columns = [location, total, fresh]

export default function TableCompose() {
  const [collapsed, setCollapsed] = useState(false)
  const [selected, setSelected] = useState<string[]>(['b'])
  return (
    <div className="w-full overflow-x-auto">
      <Table aria-label="Example" className="min-w-[560px]">
        <TableGroup>
          <TableGroupHeader
            type="open"
            count={ROWS.length}
            collapsed={collapsed}
            onToggle={() => setCollapsed((value) => !value)}
            columns={<TableColumnLabels columns={columns} />}
          />
          {collapsed
            ? null
            : ROWS.map((row) => {
                const isSelected = selected.includes(row.id)
                return (
                  <TableRow key={row.id} selected={isSelected}>
                    <TableLeadCell
                      selected={isSelected}
                      control={
                        <Checkbox
                          size={11}
                          checked={isSelected}
                          aria-label={`Select ${row.title}`}
                          onChange={() =>
                            setSelected((ids) =>
                              ids.includes(row.id)
                                ? ids.filter((id) => id !== row.id)
                                : [...ids, row.id],
                            )
                          }
                        />
                      }
                    >
                      <TableTitle>{row.title}</TableTitle>
                    </TableLeadCell>
                    <TableCell width={location.width} text={row.location} />
                    <TableCell width={total.width} text={row.total} />
                    <TableCell width={fresh.width} text={row.fresh} />
                    <TableActionCell>
                      <TableMoreButton label={`More actions for ${row.title}`} onOpen={() => {}} />
                    </TableActionCell>
                  </TableRow>
                )
              })}
        </TableGroup>
      </Table>
    </div>
  )
}
