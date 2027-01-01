import { expect, it } from 'vitest'

import { sharedStages, stageIn } from '../bulk'

import type { PipelineStage } from '@/lib/applications/pipeline'

const stage = (id: string, kind: string, name: string) => ({ id, kind, name }) as PipelineStage
const DESIGN = [
  stage('d1', 'applied', 'Applied'),
  stage('d2', 'custom', 'Phone call'),
  stage('d3', 'custom', 'Portfolio'),
  stage('d4', 'hired', 'Hired'),
]
const DATA = [
  stage('x1', 'applied', 'New'),
  stage('x2', 'hired', 'Hired'),
  stage('x3', 'custom', ' phone Call'),
]

it('offers the stages every job has, in the first one’s order', () => {
  expect(sharedStages([DESIGN, DATA]).map(({ id }) => id)).toEqual(['d1', 'd2', 'd4'])
  expect(sharedStages([DESIGN])).toEqual(DESIGN)
  expect(sharedStages([])).toEqual([])
})

it('finds a built-in stage by kind, and a job’s own by name', () => {
  expect(stageIn(DATA, DESIGN[0]!)?.id).toBe('x1')
  expect(stageIn(DATA, DESIGN[1]!)?.id).toBe('x3')
  expect(stageIn(DATA, DESIGN[2]!)).toBeUndefined()
  expect(stageIn(DATA, null)).toBeUndefined()
})
