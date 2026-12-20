// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '@/config/api-client'

import { requests } from '../requests'

import { answer } from './fake-fetch'

vi.mock('@/config/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/config/api-client')>()),
  apiClient: { get: vi.fn(), put: vi.fn(), post: vi.fn() },
}))

const api = vi.mocked(apiClient)

beforeEach(() => vi.clearAllMocks())

describe('compliance requests', () => {
  it('confirms a gate with the revision as If-Match', async () => {
    api.put.mockResolvedValue(answer({ data: [{ id: 'g', confirmed: true }] }))
    const gates = await requests.confirmComplianceGate('j1', 'g', true, 4)
    expect(api.put).toHaveBeenCalledWith(
      '/jobs/j1/compliance/g',
      { confirmed: true },
      { headers: { 'If-Match': '4' } },
    )
    expect(gates[0]?.confirmed).toBe(true)
  })

  it("reads the job's current revision for If-Match when the caller has none", async () => {
    api.get.mockResolvedValueOnce(answer({ data: { revision: 7 } }))
    api.put.mockResolvedValue(answer({ data: {} }))
    await requests.setScreeningRules('j1', { rules: [] })
    expect(api.get).toHaveBeenCalledWith('/jobs/j1')
    expect(api.put).toHaveBeenCalledWith(
      '/jobs/j1/disqualification-rules',
      { rules: [] },
      { headers: { 'If-Match': '7' } },
    )
  })

  it('reads the share kit and an empty gate list', async () => {
    api.get.mockResolvedValueOnce(answer({ data: { job_url: 'https://x/j', links: [] } }))
    expect((await requests.getShareKit('j1')).job_url).toBe('https://x/j')
    api.get.mockResolvedValueOnce(answer({ data: null }))
    expect(await requests.getComplianceGates('j1')).toEqual([])
  })
})
