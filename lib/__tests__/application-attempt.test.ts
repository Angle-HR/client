// @vitest-environment node
// Pressing Submit again after an answer got lost must repeat the same request:
// the API tells a retry by its key and its contents.
import { afterEach, describe, expect, it, vi } from 'vitest'

import { API_TIMEOUT_MS, timeoutFor } from '@/config/api-client'

import { requests } from '../requests'

import { fakeFetch, json, sentJson } from './fake-fetch'

import type { FakeRequest } from './fake-fetch'
import type { ApplicationAnswers } from '../careers/application'
import type { ApplicationAttempt } from '../careers/attempt'
import type { CareersJob } from '../careers/types'
import type { FormQuestion } from '../jobs/application-form'

const question = (key: string, type: string) =>
  ({
    key,
    id: `q-${key}`,
    type,
    label: key,
    required: true,
    options: [],
  }) as unknown as FormQuestion
const job = {
  id: 'job1',
  questions: [question('name', 'short_text'), question('cv', 'file')],
  placeholders: {},
} as unknown as CareersJob
const file = (name = 'cv.pdf') => new File(['%PDF'], name, { type: 'application/pdf' })
const declaration = { privacyAcknowledged: true, consent: false }

/** The API: each upload gets its own token, and `answers` are the applications' answers in turn. */
function api(...answers: (() => Response)[]) {
  let uploads = 0
  const calls = fakeFetch(({ url }) => {
    if (url.endsWith('/uploads')) {
      uploads += 1
      return json({ data: { url: 'https://bucket.test/f', token: `up${uploads}` } })
    }
    if (url.startsWith('https://bucket.test')) return new Response(null, { status: 200 })
    return answers.shift()?.() ?? json({ data: { received: true } }, 201)
  })
  const to = (end: string) => calls.filter((call) => call.url.endsWith(end))
  return { applications: () => to('/applications'), uploads: () => to('/uploads') }
}
const lost = () => {
  throw new TypeError('Failed to fetch')
}
const key = (call: FakeRequest | undefined) => call?.headers.get('Idempotency-Key')

const attempt = (): ApplicationAttempt => ({})
const send = (answers: ApplicationAnswers, state: ApplicationAttempt) =>
  requests.submitApplication(job, answers, declaration, undefined, undefined, state)

afterEach(() => vi.unstubAllGlobals())

describe('sending an application again', () => {
  it('repeats the same request when the first answer was lost, without uploading again', async () => {
    const server = api(lost)
    const state = attempt()
    const answers = { name: 'Ada', cv: [file()] }
    await expect(send(answers, state)).rejects.toThrow()
    await send(answers, state)

    const [first, second] = server.applications()
    expect(key(first)).toMatch(/^[A-Za-z0-9_.:-]{8,64}$/)
    expect(key(second)).toBe(key(first))
    expect(second!.body).toBe(first!.body)
    expect(server.uploads()).toHaveLength(1)
  })

  it('uses a new key and fresh uploads once an answer or a file has changed', async () => {
    const server = api(lost, lost)
    const state = attempt()
    const cv = file()
    await expect(send({ name: 'Ada', cv: [cv] }, state)).rejects.toThrow()
    await expect(send({ name: 'Ada L', cv: [cv] }, state)).rejects.toThrow()
    await send({ name: 'Ada L', cv: [file('new.pdf')] }, state)

    const keys = server.applications().map(key)
    expect(new Set(keys).size).toBe(3)
    // An application that did arrive has used up its files, so none is sent twice.
    const tokens = server
      .applications()
      .map((call) => /up\d/.exec(JSON.stringify(sentJson(call)))?.[0])
    expect(tokens).toEqual(['up1', 'up2', 'up3'])
  })

  it('uploads the files again when the API refused what was sent', async () => {
    const refused = () => json({ error: { code: 'VALIDATION_ERROR', message: 'x' } }, 400)
    const server = api(refused)
    const state = attempt()
    const answers = { name: 'Ada', cv: [file()] }
    await expect(send(answers, state)).rejects.toThrow()
    await send(answers, state)
    expect(server.uploads()).toHaveLength(2)
    expect(JSON.stringify(sentJson(server.applications()[1]!))).toContain('up2')
  })

  it('never uses one key for two forms', async () => {
    const server = api()
    await send({ name: 'Ada' }, attempt())
    await send({ name: 'Ada' }, attempt())
    const [first, second] = server.applications()
    expect(key(second)).not.toBe(key(first))
  })
})

describe('a request that gets no answer', () => {
  it('has a time limit, longer when there is a file to send', () => {
    expect(timeoutFor({ title: 'Chef' })).toBe(API_TIMEOUT_MS)
    expect(timeoutFor(undefined)).toBe(API_TIMEOUT_MS)
    const tenMegabytes = new Blob([new Uint8Array(10 * 1024 * 1024)])
    // 10 MB at 256 kbit/s takes over five minutes.
    expect(timeoutFor(tenMegabytes)).toBeGreaterThan(5 * 60_000)
    const form = new FormData()
    form.append('file', tenMegabytes)
    form.append('name', 'cv')
    expect(timeoutFor(form)).toBe(timeoutFor(tenMegabytes))
  })

  it('is given that limit for the API and for the file store', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    api()
    await send({ name: 'Ada', cv: [file()] }, attempt())
    expect(timeout.mock.calls.flat()).toEqual([API_TIMEOUT_MS, timeoutFor(file()), API_TIMEOUT_MS])
    timeout.mockRestore()
  })
})
