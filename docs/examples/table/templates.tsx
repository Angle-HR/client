'use client'

import { useState } from 'react'

import { SelectionToolbar } from '@/components/jobs/selection-toolbar'
import { TemplatesBoard } from '@/components/jobs/templates/templates-board'
import { TemplatesTable } from '@/components/jobs/templates/templates-table'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { groupTemplates, pinAction } from '@/lib/jobs/templates'

import type { JobTemplate } from '@/lib/jobs/templates'

// The Templates tab, the real list and grid with demo templates: Figma's "Job
// Template and secondary action" (8928:518336). Tick a few for the bar, or
// Shift-click a run; drag a row or card to the other group to pin or unpin it.
// A click on a row would open the template; here it does nothing.
const people = {
  alice: { name: 'Alice Morgan', colour: 'blue' },
  owen: { name: 'Owen Hart', colour: 'green' },
  fiona: { name: 'Fiona Reyes', colour: 'orange' },
} as const

const template = (
  id: string,
  title: string,
  by: keyof typeof people,
  pinned: boolean,
  timesUsed: number,
  lastUsedAt: string,
): JobTemplate => ({
  id,
  title,
  department: 'Design',
  employmentType: 'Part-time',
  createdBy: people[by],
  visibility: 'Everyone',
  timesUsed,
  lastUsedAt,
  pinned,
  ownedByMe: by === 'alice',
})

const START = [
  template('a', 'Marketing Specialist', 'owen', true, 27, '2026-12-18'),
  template('b', 'Data Analyst', 'alice', true, 29, '2026-12-11'),
  template('c', 'Frontend Developer', 'alice', false, 5, '2026-12-08'),
  template('d', 'Content Strategist', 'fiona', false, 4, '2026-11-10'),
  template('e', 'Graphic Designer', 'alice', false, 3, '2026-05-14'),
]

const VIEWS = [
  { key: 'list', label: 'List' },
  { key: 'grid', label: 'Grid' },
] as const

export default function TableTemplates() {
  const [templates, setTemplates] = useState(START)
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [last, setLast] = useState<string | null>(null)
  const groups = groupTemplates(templates)
  const order = groups.flatMap((group) => group.templates.map((t) => t.id))
  const chosen = templates.filter((t) => selected.has(t.id))

  function select(id: string, { range }: { range: boolean }) {
    const next = new Set(selected)
    const from = last ? order.indexOf(last) : -1
    const to = order.indexOf(id)
    if (range && from !== -1) {
      for (const each of order.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(each)
    } else if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
    setLast(id)
  }

  function pin(ids: string[], pinned: boolean) {
    setTemplates((list) => list.map((t) => (ids.includes(t.id) ? { ...t, pinned } : t)))
  }

  const menu = () => {}
  return (
    <div className="relative flex min-h-[420px] w-full flex-col gap-[12px]">
      <SegmentedControl
        aria-label="View"
        options={VIEWS}
        value={view}
        onValueChange={setView}
        toggle={false}
        className="self-start"
      />
      {view === 'list' ? (
        <div className="w-full overflow-auto scroll-pt-[32px] scroll-pl-[279px] max-sm:scroll-pl-[198px]">
          <TemplatesTable
            groups={groups}
            selectedIds={selected}
            menuTemplateId={null}
            onSelect={select}
            onOpenMenu={menu}
            onOpen={() => {}}
            onMove={pin}
          />
        </div>
      ) : (
        <div className="flex max-h-[520px] flex-col">
          <TemplatesBoard
            groups={groups}
            selectedIds={selected}
            menuColumn={null}
            menuTemplateId={null}
            onSelect={select}
            onOpen={() => {}}
            onOpenMenu={menu}
            onOpenColumnMenu={menu}
            onMove={(id, pinned) => pin(selected.has(id) ? [...selected] : [id], pinned)}
          />
        </div>
      )}
      {chosen.length > 0 ? (
        <SelectionToolbar
          kind="templates"
          count={chosen.length}
          pin={pinAction(chosen)}
          onPin={() => {
            pin([...selected], pinAction(chosen) === 'pin')
            setSelected(new Set())
          }}
          onDuplicate={() => setSelected(new Set())}
          onDelete={() => {
            setTemplates((list) => list.filter((t) => !selected.has(t.id)))
            setSelected(new Set())
          }}
          onClear={() => setSelected(new Set())}
        />
      ) : null}
    </div>
  )
}
