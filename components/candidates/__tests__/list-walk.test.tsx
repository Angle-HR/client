// A profile open over the Candidates page: its arrows, count and close follow that list.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import CandidatesRoute from '@/app/dashboard/candidates/page'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'

const listeners = new Set<() => void>()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (notify) => {
          listeners.add(notify)
          return () => listeners.delete(notify)
        },
        () => window.location.search,
      ),
    ),
}))

const LIST = '/dashboard/candidates?q=a'
/** In the list's order; a2 and a3 applied to the same job. */
const PEOPLE = [
  ['a1', 'job2', 'Anna Bell'],
  ['a2', 'job1', 'Ben Cole'],
  ['a3', 'job1', 'Cara Diaz'],
  ['a4', 'job2', 'Dan Eze'],
].map(([application_id, job_id, name]) => ({
  application_id,
  job_id,
  name,
  job_title: 'Chef',
  stage: 'Applied',
  stage_kind: 'applied',
  submitted_at: '',
  other_applications: 0,
}))
let cursor: string | undefined
/** Not a row: another application of someone who is. */
const outside = { application_id: 'a9', job_id: 'job1', name: 'Anna Bell' }
beforeEach(() => {
  cursor = undefined
  window.localStorage.clear()
  for (const change of ['replaceState', 'pushState'] as const) {
    const real = window.history[change].bind(window.history)
    vi.spyOn(window.history, change).mockImplementation((...args) => {
      real(...args)
      listeners.forEach((notify) => notify())
    })
  }
  fakeFetch(async ({ url }) => {
    if (/parsed-resume|signatures|mailbox/.test(url)) return json({ error: {} }, 404)
    const reply = (): unknown => {
      if (url.startsWith('/hiring/candidates'))
        return { items: PEOPLE, next_cursor: cursor, matches_in_other_tabs: false }
      if (url === '/hiring/me') return { user_id: 'u1', permissions: [] }
      if (/^\/jobs\/job\d$/.test(url)) return { id: url.slice(6), title: 'Chef', status: 'open' }
      if (url.endsWith('/stages'))
        return [
          { id: 's1', key: 'applied', name: 'Applied', kind: 'applied' },
          { id: 's2', key: 'shortlisted', name: 'Shortlisted', kind: 'shortlisted' },
        ]
      if (/^\/jobs\/job\d\/applications$/.test(url))
        return { items: [], counts: {}, stage_counts: {} }
      const one = [...PEOPLE, outside].find(
        (person) => url === `/jobs/${person.job_id}/applications/${person.application_id}`,
      )
      return one
        ? {
            id: one.application_id,
            name: one.name,
            status: 'in_review',
            stage_id: 's1',
            can_decide: true,
            tags: [],
          }
        : []
    }
    return json({ data: reply() })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

async function open(query = 'candidate=a2&for=job1'): Promise<void> {
  window.history.replaceState(null, '', `${LIST}&${query}`)
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CandidatesRoute />
    </QueryClientProvider>,
  )
  await screen.findByRole('dialog', { name: /./ })
  await waitFor(() => expect(line()).toContain('in Candidates'))
}
const button = (name: string) => screen.getByRole('button', { name })
const line = () => screen.getByText('Candidates', { selector: 'p *' }).parentElement?.textContent
const profile = (name: string) => screen.findByRole('dialog', { name })

it('counts and walks the list, to other jobs too, as a side panel', async () => {
  await open()
  expect(line()).toContain('2 of 4 in Candidates')
  // Not full view, until it's asked for.
  fireEvent.click(button('Full view'))
  fireEvent.click(button('Previous candidate'))
  await profile('Anna Bell')
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  expect(line()).toContain('1 of 4')
  expect(window.location.search).toBe('?q=a&candidate=a1&for=job2')
  // It stays full from one to the next.
  expect(button('Exit full view')).toBeTruthy()
  fireEvent.click(button('Next candidate'))
  await profile('Ben Cole')
  fireEvent.click(button('Next candidate'))
  await profile('Cara Diaz')
  expect(line()).toContain('3 of 4')
})

it('says there are more when only some are loaded', async () => {
  cursor = 'more'
  await open()
  expect(line()).toContain('2 of 4+ in Candidates')
})

it('keeps the place while another application of theirs is open', async () => {
  await open('candidate=a9&for=job1&at=a1')
  expect(line()).toContain('1 of 4 in Candidates')
  expect(button('Previous candidate')).toBeDisabled()
  fireEvent.click(button('Next candidate'))
  await profile('Ben Cole')
  expect(window.location.search).not.toContain('at=')
})

it('closes to the list, and opens as a side panel again', async () => {
  await open()
  fireEvent.click(button('Full view'))
  fireEvent.click(button('Close'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(window.location.href).toMatch(/candidates\?q=a$/)
  fireEvent.click(screen.getByRole('link', { name: 'Ben Cole' }))
  await profile('Ben Cole')
  expect(button('Full view')).toBeTruthy()
})

it('closes with the browser’s Back when the list is one step behind', async () => {
  const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined)
  vi.stubGlobal('navigation', {
    currentEntry: { index: 1 },
    entries: () => [{ url: `${window.location.origin}${LIST}` }, { url: null }],
  })
  await open()
  act(() => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
  })
  expect(back).toHaveBeenCalledTimes(1)
})
