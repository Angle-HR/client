// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { refuseJobWrite } from '../../scripts/mock-api/revisions.mjs'
import { requests } from '../requests'

import { fakeFetch, json } from './fake-fetch'

const jobs = [{ id: 'j1', revision: 5 }]

describe('the local mock API: changing a job', () => {
  it('takes the current revision, quoted or not', () => {
    for (const sent of ['5', '"5"', 'W/"5"']) {
      expect(refuseJobWrite('PATCH', '/jobs/j1', sent, jobs)).toBeNull()
    }
  })

  it('refuses an old revision with 409 and says which one is current', () => {
    expect(refuseJobWrite('PATCH', '/jobs/j1', '3', jobs)).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      details: { current_revision: 5 },
    })
  })

  it('refuses a missing or unreadable revision', () => {
    expect(refuseJobWrite('DELETE', '/jobs/j1', undefined, jobs)?.status).toBe(428)
    expect(refuseJobWrite('PUT', '/jobs/j1/details', 'banana', jobs)?.status).toBe(400)
  })

  it('leaves everything that is not a change to the job itself alone', () => {
    for (const [method, path] of [
      ['GET', '/jobs/j1'],
      ['POST', '/jobs'],
      ['POST', '/jobs/bulk'],
      ['POST', '/jobs/j1/duplicate'],
      ['PUT', '/jobs/j1/applications/a1/stage'],
    ] as const) {
      expect(refuseJobWrite(method, path, undefined, jobs), `${method} ${path}`).toBeNull()
    }
    // No such job: the route answers its own 404.
    expect(refuseJobWrite('PATCH', '/jobs/gone', '3', jobs)).toBeNull()
  })

  it('checks every job write the app sends with a revision', async () => {
    const calls = fakeFetch(() => json({ data: {} }))
    await requests.updateJob('j1', {}, 3)
    await requests.completeJobDetails('j1', {}, 3)
    await requests.setJobMembers('j1', [], 3)
    await requests.publishJob('j1', 3)
    await requests.transitionJob('j1', 'pause', 3)
    await requests.deleteJob('j1', 3)
    await requests.setJobMarkets('j1', { location_mode: 'remote', markets: [] }, 3)
    await requests.setScreeningRules('j1', { rules: [] }, 3)
    await requests.confirmComplianceGate('j1', 'g1', true, 3)
    await requests.setJobClosingDate('j1', '2027-01-31', 3)
    await requests.saveApplicationForm('j1', { questions: [] }, 3)
    expect(calls).toHaveLength(11)
    for (const { method, url, headers } of calls) {
      const refused = refuseJobWrite(method.toUpperCase(), url, headers.get('If-Match'), jobs)
      expect(refused?.status, `${method} ${url}`).toBe(409)
    }
  })
})
