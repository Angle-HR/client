// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { refuseJobWrite } from '../../scripts/mock-api/revisions.mjs'
import { requests } from '../requests'

import { fakeFetch, json } from './fake-fetch'

let count = 0
/** A job on a server that moves it on with every write, and answers with `shape(revision)`. */
function server(shape: (revision: number) => unknown = (revision) => ({ revision })) {
  const job = { id: `job-${(count += 1)}`, revision: 3 }
  const sent: (string | null)[] = []
  fakeFetch(({ method, url, headers }) => {
    if (method === 'get') return json({ data: { ...job } })
    sent.push(headers.get('If-Match'))
    const refused = refuseJobWrite(method.toUpperCase(), url, headers.get('If-Match'), [job])
    if (refused) return json({ error: refused }, refused.status)
    job.revision += 1
    return json({ data: shape(job.revision) })
  })
  return { job, sent }
}

describe('the revision a job write carries', () => {
  it('follows this app’s own writes from the one the page holds', async () => {
    const { job, sent } = server()
    for (let i = 0; i < 4; i += 1) await requests.updateJob(job.id, {}, 3)
    expect(sent).toEqual(['3', '4', '5', '6'])
  })

  it('is read from every answer that has one: the job, its form, a publish', async () => {
    for (const shape of [
      (revision: number) => ({ revision }),
      (revision: number) => ({ job_revision: revision }),
      (revision: number) => ({ job: { revision } }),
    ]) {
      const { job, sent } = server(shape)
      await requests.saveApplicationForm(job.id, {}, 3)
      await requests.completeJobDetails(job.id, {}, 3)
      expect(sent).toEqual(['3', '4'])
    }
  })

  it('never steps over a change someone else made, before or between ours', async () => {
    const { job, sent } = server()
    await requests.updateJob(job.id, {}, 3)
    job.revision += 1
    await expect(requests.updateJob(job.id, {}, 3)).rejects.toThrow()
    await expect(requests.updateJob(job.id, {}, 3)).rejects.toThrow()
    expect(sent).toEqual(['3', '4', '3'])
    // Loaded again, it can be saved again.
    await requests.updateJob(job.id, {}, job.revision)
    expect(job.revision).toBe(6)
  })

  it('does not step over a change that slipped in before our answer was read', async () => {
    const { job, sent } = server((revision) => ({ revision: revision + 1 }))
    await requests.updateJob(job.id, {}, 3)
    job.revision += 1
    await expect(requests.updateJob(job.id, {}, 3)).rejects.toThrow()
    expect(sent).toEqual(['3', '3'])
  })

  it('a read by itself is no reason to send a newer one', async () => {
    const { job, sent } = server()
    job.revision = 8
    await requests.getJob(job.id)
    await expect(requests.updateJob(job.id, {}, 3)).rejects.toThrow()
    expect(sent).toEqual(['3'])
  })

  it('one job’s writes say nothing about another’s', async () => {
    const { job } = server()
    await requests.updateJob(job.id, {}, 3)
    const other = server()
    await requests.updateJob(other.job.id, {}, 3)
    expect(other.sent).toEqual(['3'])
  })

  it('without one, the current one is read just before', async () => {
    const { job, sent } = server()
    job.revision = 7
    await requests.transitionJob(job.id, 'pause')
    expect(sent).toEqual(['7'])
  })

  it('works again after the server has gone back, as when the mock API restarts', async () => {
    const { job } = server()
    await requests.updateJob(job.id, {}, 3)
    job.revision = 3
    await expect(requests.updateJob(job.id, {}, 3)).rejects.toThrow()
    await requests.updateJob(job.id, {}, 3)
    expect(job.revision).toBe(4)
  })
})
