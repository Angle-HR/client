// The requests that don't go to the Open HR API the usual way: the waitlist's
// own service, a CV upload to a pre-signed address, and the jobs export.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearCsrfToken, setCsrfToken } from '@/lib/csrf'
import { requests } from '@/lib/requests'
import { WAITLIST_API_URL, waitlistRequests } from '@/lib/waitlist/api'

import { fakeFetch, json, sentJson } from './fake-fetch'

import type { CareersJob } from '@/lib/careers/types'
import type { FormQuestion } from '@/lib/jobs/application-form'

beforeEach(() => setCsrfToken('tok'))
afterEach(() => {
  vi.unstubAllGlobals()
  clearCsrfToken()
})

describe('the waitlist service', () => {
  it('posts JSON to the waitlist address, without cookies, the token or a slow wait', async () => {
    const calls = fakeFetch(() => json({ data: { id: 'w1', position: 12 } }))

    const result = await waitlistRequests.joinWaitlist({ email: 'a@b.co' } as never)

    expect(result).toEqual({ id: 'w1', position: 12 })
    const [sent] = calls
    expect(sent!.method).toBe('post')
    expect(sent!.url).toBe(`${WAITLIST_API_URL}/waitlist`)
    expect(sentJson(sent!)).toEqual({ email: 'a@b.co' })
    expect(sent!.headers.get('Content-Type')).toBe('application/json')
    expect(sent!.credentials).toBe('same-origin')
    expect(sent!.headers.get('X-CSRF-Token')).toBeNull()
    // A request that takes over 15 s fails rather than hangs.
    expect(sent!.signal).toBeInstanceOf(AbortSignal)
  })

  it('reads the survey lists', async () => {
    const calls = fakeFetch(() => json({ data: [{ id: 'i1', name: 'Retail' }] }))
    expect(await waitlistRequests.getIndustries()).toEqual([{ id: 'i1', name: 'Retail' }])
    expect(calls[0]!.url).toBe(`${WAITLIST_API_URL}/industries`)
  })
})

describe('a CV upload', () => {
  const question = {
    key: 'cv',
    id: 'q_cv',
    section: 'profile',
    type: 'file',
    label: 'CV',
    description: '',
    required: true,
    locked: false,
    options: [],
  } as unknown as FormQuestion
  const job = { id: 'job1', questions: [question], placeholders: {} } as unknown as CareersJob

  it('puts the file at the pre-signed address with only its headers, then applies once', async () => {
    const calls = fakeFetch((request) => {
      if (request.url === '/public/jobs/job1/uploads') {
        return json({
          data: {
            url: 'https://bucket.test/cv?sig=abc',
            method: 'PUT',
            headers: { 'Content-Type': 'application/pdf' },
            token: 'up1',
          },
        })
      }
      if (request.url.startsWith('https://bucket.test')) return new Response(null, { status: 200 })
      return json({ data: { id: 'app1' } })
    })
    const file = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' })

    await requests.submitApplication(
      job,
      { cv: [file] },
      { privacyAcknowledged: true, consent: false },
    )

    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      'post /public/jobs/job1/uploads',
      'put https://bucket.test/cv',
      'post /public/jobs/job1/applications',
    ])
    const put = calls[1]!
    expect(put.params).toEqual({ sig: 'abc' })
    expect(put.body).toBe(file)
    expect(put.headers.get('Content-Type')).toBe('application/pdf')
    expect(put.headers.get('X-CSRF-Token')).toBeNull()
    expect(put.credentials).toBe('same-origin')
    expect(calls[2]!.headers.get('Idempotency-Key')).toBeTruthy()
    expect(JSON.stringify(sentJson(calls[2]!))).toContain('up1')
  })

  it('sends the file nowhere, and does not apply, when the upload has no address', async () => {
    const calls = fakeFetch((request) =>
      request.url === '/public/jobs/job1/uploads' ? json({ data: { token: 'up1' } }) : json({}),
    )
    const file = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' })

    await expect(
      requests.submitApplication(
        job,
        { cv: [file] },
        { privacyAcknowledged: true, consent: false },
      ),
    ).rejects.toThrow()

    expect(calls.map((call) => call.url)).toEqual(['/public/jobs/job1/uploads'])
  })
})

describe('the jobs export', () => {
  it('comes back as the text it is, even when that text is JSON', async () => {
    const calls = fakeFetch(() => json([{ id: 'job1' }]))
    expect(await requests.exportJobs({ ids: ['a', 'b'], format: 'json' })).toBe('[{"id":"job1"}]')
    expect(calls[0]!.params).toEqual({ ids: 'a,b', format: 'json' })
  })
})

describe('a careers page job', () => {
  it('is null when the job is gone, and an error for anything else', async () => {
    const answers = [json({}, 404), json({}, 410), json({}, 500)]
    fakeFetch(() => answers.shift()!)
    expect(await requests.getPublicJob('acme', 'job1')).toBeNull()
    expect(await requests.getPublicJob('acme', 'job1')).toBeNull()
    await expect(requests.getPublicJob('acme', 'job1')).rejects.toThrow()
  })
})

describe('a company’s careers page', () => {
  const job = (id: string) => ({
    public_id: id,
    title: `Role ${id}`,
    team: 'Design',
    location: 'Berlin, Germany',
    workplace_type: 'hybrid',
    employment_type: 'part_time',
    url: `https://tryopenhr.com/j/${id}`,
  })
  const company = { slug: 'acme', name: 'Acme', about: 'We make things.', teams: ['Design'] }

  it('reads every page of open jobs, and draws them under the company', async () => {
    const pages = [
      { ...company, logo_url: 'https://acme.test/logo.png', jobs: [job('a')], next_cursor: 'c1' },
      { ...company, logo_url: 'https://acme.test/logo.png', jobs: [job('b')] },
    ]
    const calls = fakeFetch(() => json({ data: pages.shift() }))
    const page = await requests.getCareersPage('acme')
    expect(calls.map(({ url, params }) => [url, params])).toEqual([
      ['/public/companies/acme', { limit: '50' }],
      ['/public/companies/acme', { limit: '50', cursor: 'c1' }],
    ])
    expect(page?.company).toEqual({
      name: 'Acme',
      about: 'We make things.',
      logo: 'https://acme.test/logo.png',
    })
    expect(page?.roles.map((role) => role.id)).toEqual(['a', 'b'])
    expect(page?.roles[0]).toEqual({
      id: 'a',
      title: 'Role a',
      team: 'Design',
      location: 'Berlin, Germany',
      workplace: 'Hybrid',
      employmentType: 'Part time',
    })
  })

  it('leaves out what a job doesn’t say, rather than guess', async () => {
    fakeFetch(() => json({ data: { ...company, jobs: [{ public_id: 'a', title: 'Role' }, {}] } }))
    expect((await requests.getCareersPage('acme'))?.roles).toEqual([
      { id: 'a', title: 'Role', team: '', location: undefined, workplace: '', employmentType: '' },
    ])
  })

  it('is null when no company has that address, and an error when any page fails', async () => {
    fakeFetch(() => json({}, 404))
    expect(await requests.getCareersPage('nobody')).toBeNull()
    const answers = [
      json({ data: { ...company, jobs: [job('a')], next_cursor: 'c1' } }),
      json({}, 500),
    ]
    fakeFetch(() => answers.shift()!)
    await expect(requests.getCareersPage('acme')).rejects.toThrow()
  })
})
