'use client'

import { useState } from 'react'

import { MoveToMenu } from '@/components/applications/move-to-menu'

import type { PipelineStage, StageKind } from '@/lib/applications/pipeline'

const stage = (kind: StageKind, name: string, position: number): PipelineStage => ({
  id: kind,
  key: kind,
  name,
  kind,
  position,
  count: 0,
  final: kind === 'hired' || kind === 'disqualified',
})

const STAGES = [
  stage('shortlisted', 'Shortlisted', 1),
  stage('interview', 'Interview', 2),
  stage('offer', 'Offer', 3),
  stage('hired', 'Hired', 4),
  stage('disqualified', 'Disqualified', 5),
]

// The candidate panel's Move to: Figma 11311:249926. The stage the candidate
// is in is disabled.
export default function MenusMoveTo() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('shortlisted')
  return (
    <MoveToMenu
      open={open}
      onOpenChange={setOpen}
      options={STAGES.map((each) => ({ stage: each, enabled: each.id !== current }))}
      onPick={(to) => setCurrent(to.id)}
      onAddStage={() => {}}
      disabled={false}
      align="start"
    />
  )
}
