'use client'

import { useState } from 'react'

import { RadioButton } from '@/components/ui/selection-controls'
import {
  TABLE_COLUMNS,
  TableCell,
  TableLeadCell,
  TableRow,
  TableTitle,
} from '@/components/ui/table'
import { Chip } from '@/components/ui/tags'

// The short layout: the "Choose a template" picker's rows (Figma 9000:459262).
// The radio shows on hover and once picked; a click anywhere on the row picks
// it, and the arrow keys move between them.
const TEMPLATES = [
  { id: 'a', title: 'UX Researcher', team: 'Design · Part-time', by: 'Alice', who: 'Everyone' },
  { id: 'b', title: 'Data Analyst', team: 'Analytics · Contract', by: 'Owen', who: 'Only me' },
  { id: 'c', title: 'Product Designer', team: 'Design · Full-time', by: 'Fiona', who: 'Everyone' },
]
const [createdBy, visibility] = TABLE_COLUMNS.templates

export default function TablePicker() {
  const [picked, setPicked] = useState('b')
  return (
    <div role="radiogroup" aria-label="Templates" className="flex w-full max-w-[658px] flex-col">
      {TEMPLATES.map((template) => (
        <TableRow
          key={template.id}
          layout="short"
          role="presentation"
          selected={picked === template.id}
          onClick={() => setPicked(template.id)}
          className="cursor-pointer"
        >
          <TableLeadCell
            as="span"
            selected={picked === template.id}
            control={
              <RadioButton
                name="docs-template"
                textPosition="none"
                aria-label={template.title}
                checked={picked === template.id}
                onChange={() => setPicked(template.id)}
              />
            }
          >
            <TableTitle width="hug">{template.title}</TableTitle>
            <Chip fill="transparent" tone="secondary" withIcon={false} label={template.team} />
          </TableLeadCell>
          <TableCell as="span" width={createdBy.width} text={template.by} />
          <TableCell as="span" width={visibility.width} text={template.who} />
        </TableRow>
      ))}
    </div>
  )
}
