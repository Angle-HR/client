import { describe, expect, it } from 'vitest'

import { leaveNote, takeNote } from '../contracts/paths'

describe('the note a contract leaves as it closes', () => {
  const left = { jobId: 'job1', stageId: 'offer', message: 'Draft saved' }

  it('is read once, by its own job’s page', () => {
    leaveNote(left)
    expect(takeNote('job2')).toBeNull()
    expect(takeNote('job1')).toEqual(left)
    expect(takeNote('job1')).toBeNull()
  })

  it('is read by the jobs page, whichever job it’s for', () => {
    leaveNote(left)
    expect(takeNote()).toEqual(left)
    expect(takeNote()).toBeNull()
  })
})
