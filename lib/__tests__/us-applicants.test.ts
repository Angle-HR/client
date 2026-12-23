import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/config/api-client'

import { hasUsApplicants, isUsJob, type LoadApplicants } from '../jobs/us-applicants'

const job = (id: string, location = 'UK', totalApplicants = 3) => ({
  id,
  location,
  totalApplicants,
})
const page = (countries: string[], nextCursor?: string) => ({
  items: countries.map((country) => ({ country })),
  nextCursor,
})

describe('isUsJob', () => {
  it.each(['US', 'USA', ' united states ', 'UK, US'])('%s is', (location) => {
    expect(isUsJob({ location })).toBe(true)
  })
  it.each(['UK', 'Anywhere', 'UK, IE', ''])('"%s" is not', (location) => {
    expect(isUsJob({ location })).toBe(false)
  })
})

describe('hasUsApplicants', () => {
  it('finds a US applicant of a job elsewhere, on any page', async () => {
    const load = vi.fn<LoadApplicants>(async (_id, cursor) =>
      cursor ? page(['US']) : page(['GB', 'DE'], '2'),
    )
    expect(await hasUsApplicants([job('a')], load)).toBe(true)
    expect(load.mock.calls).toEqual([
      ['a', undefined],
      ['a', '2'],
    ])
  })

  it('finds one on a job that is not being deleted', async () => {
    const load: LoadApplicants = async (id) => page(id === 'f' ? ['US'] : ['FR'])
    expect(
      await hasUsApplicants(
        ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => job(id)),
        load,
      ),
    ).toBe(true)
  })

  it('asks nothing for a US job with applicants, or for jobs without any', async () => {
    const load = vi.fn<LoadApplicants>()
    expect(await hasUsApplicants([job('a'), job('b', 'UK, US')], load)).toBe(true)
    expect(await hasUsApplicants([job('a', 'US', 0)], load)).toBe(false)
    expect(load).not.toHaveBeenCalled()
  })

  it('is false when nobody is in the US', async () => {
    expect(await hasUsApplicants([job('a'), job('b')], async () => page(['GB', '']))).toBe(false)
  })

  const failed = (status: number) =>
    new ApiError('Failed', {
      method: 'GET',
      url: '/x',
      kind: 'response',
      response: { status, data: undefined, headers: new Headers() },
    } as unknown as ConstructorParameters<typeof ApiError>[1])

  it('skips a job this person cannot open, but any other failure is one', async () => {
    const load =
      (status: number): LoadApplicants =>
      async (id) => {
        if (id === 'a') throw failed(status)
        return page(['US'])
      }
    expect(await hasUsApplicants([job('a'), job('b')], load(403))).toBe(true)
    await expect(hasUsApplicants([job('a'), job('b')], load(500))).rejects.toThrow('Failed')
  })

  it('stops at the first jobs that answer it', async () => {
    const load = vi.fn<LoadApplicants>(async () => page(['US']))
    await hasUsApplicants(
      ['a', 'b', 'c', 'd', 'e'].map((id) => job(id)),
      load,
    )
    expect(load).not.toHaveBeenCalledWith('e', undefined)
  })
})
