'use client'

import { useState } from 'react'

import { CandidatesBoard } from '@/components/applications/candidates-board'

import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage, StageKind } from '@/lib/applications/pipeline'

const stage = (kind: StageKind, name: string, position: number): PipelineStage => ({
  id: kind,
  key: kind,
  name,
  kind,
  position,
  count: 0,
  final: false,
})

const STAGES = [
  stage('applied', 'Applied', 0),
  stage('shortlisted', 'Shortlisted', 1),
  stage('interview', 'Interview', 2),
]

const person = (
  id: string,
  name: string,
  stageId: string,
  more: Partial<Applicant>,
): Applicant => ({
  id,
  name,
  email: `${id}@example.com`,
  country: 'GB',
  source: '',
  status: 'received',
  flagCount: 0,
  hasFiles: false,
  isNew: false,
  submittedAt: '2026-12-08T09:00:00Z',
  stageId,
  followed: false,
  noteCount: 0,
  tagIds: [],
  experience: '4 yrs',
  company: 'Northwind',
  links: [],
  ...more,
})

const START = [
  person('amara', 'Amara Okafor', 'applied', {
    isNew: true,
    links: [
      { kind: 'website', url: 'https://example.com' },
      { kind: 'linkedin', url: 'https://example.com/in' },
    ],
  }),
  person('jonas', 'Jonas Weber', 'applied', { country: 'DE', company: 'Lumen' }),
  person('sofia', 'Sofia Martinez', 'shortlisted', { country: 'ES', experience: '7 yrs' }),
]

// The candidates page's grid view: one column per stage. Drag a card to move
// the candidate, click it to select it.
export default function BoardCandidates() {
  const [rows, setRows] = useState(START)
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="max-h-[420px] w-full overflow-y-auto">
      <CandidatesBoard
        rows={rows}
        stages={STAGES}
        selectedId={open}
        onOpen={(id) => setOpen(open === id ? null : id)}
        onMove={(row, to) =>
          setRows((list) =>
            list.map((each) => (each.id === row.id ? { ...each, stageId: to.id } : each)),
          )
        }
        canDecide
      />
    </div>
  )
}
