import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ApplicationFormRoute from '@/app/dashboard/jobs/new/application/page'
import JobDetailsRoute from '@/app/dashboard/jobs/new/page'
import { openMail } from '@/components/unsaved-changes'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'

import type { ReactElement } from 'react'

const JOB = '11111111-1111-4111-8111-111111111111'
const router = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  prefetch: vi.fn(),
}))
const address = vi.hoisted(() => ({ search: '' }))

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/dashboard/jobs/new',
  useSearchParams: () => new URLSearchParams(address.search),
}))

let status = 'draft'
let saveFails = false
/** Holds a save's answer back until a test lets it through. */
let saveArrives: Promise<void> = Promise.resolve()
let description = ''
/** The server may tidy what it saved, so the next read can differ. */
let tidied = false
/** The part of the browser's Navigation API the page listens to; jsdom has none. */
let navigation: EventTarget & { currentEntry: { index: number } }

beforeEach(() => {
  status = 'draft'
  saveFails = false
  saveArrives = Promise.resolve()
  description = ''
  tidied = false
  address.search = `job=${JOB}`
  navigation = Object.assign(new EventTarget(), { currentEntry: { index: 3 } })
  vi.stubGlobal('navigation', navigation)
  fakeFetch(async ({ url, method }) => {
    if (method !== 'get') await saveArrives
    if (method !== 'get') tidied = true
    // Long enough for the page to redraw between answers, as with a real server.
    else if (tidied) await new Promise((resolve) => setTimeout(resolve, 20))
    if (method !== 'get' && saveFails) return json({ error: { message: 'Down' } }, 500)
    if (url.endsWith('/application-form'))
      return json({
        data: {
          job_id: JOB,
          questions: [
            {
              id: tidied ? 'q1-saved' : 'q1',
              section: 'personal_information',
              position: 0,
              type: 'short_text',
              label: 'Nickname',
              required: true,
            },
          ],
          declarations: [],
        },
      })
    if (/\/jobs\/[^/]+$/.test(url))
      return json({
        data: {
          id: JOB,
          title: 'Designer',
          description_sections: { role: description },
          status,
          revision: 1,
        },
      })
    if (/departments|templates|people|timezones|skills|members/.test(url)) return json({ data: [] })
    return json({ data: {} })
  })
})
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

function show(page: ReactElement): void {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>)
}

async function typeTitle(title = 'Senior designer'): Promise<void> {
  show(<JobDetailsRoute />)
  fireEvent.change(await screen.findByDisplayValue('Designer'), { target: { value: title } })
}

const asked = () => screen.queryByRole('dialog', { name: 'Discard changes?' })
const answer = (name: string) => fireEvent.click(within(asked()!).getByRole('button', { name }))

/** Whether the browser would ask before a reload or closing the tab. */
function reloadAsks(): boolean {
  const event = new Event('beforeunload', { cancelable: true })
  act(() => void window.dispatchEvent(event))
  return event.defaultPrevented
}

/** Presses the browser's Back; true when the page held it. */
function browserBack(): boolean {
  const event = Object.assign(new Event('navigate', { cancelable: true }), {
    navigationType: 'traverse',
    destination: { index: 2 },
  })
  act(() => void navigation.dispatchEvent(event))
  return event.defaultPrevented
}

/** Clicks a link; true when the page held it. */
function follow(link: HTMLElement, init?: MouseEventInit): boolean {
  // jsdom can't navigate, so the click ends here if the page lets it through.
  let held = true
  const end = (event: Event) => {
    held = false
    event.preventDefault()
  }
  link.addEventListener('click', end)
  fireEvent.click(link, init)
  link.removeEventListener('click', end)
  return held
}

describe('job details with edits that are not saved', () => {
  it('Back asks first; Keep editing keeps them and Discard leaves', async () => {
    await typeTitle()
    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]!)
    expect(router.push).not.toHaveBeenCalled()
    answer('Keep editing')
    expect(asked()).toBeNull()
    expect(screen.getByDisplayValue('Senior designer')).toBeTruthy()

    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[1]!)
    answer('Discard')
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/dashboard/jobs')
  })

  it('a link asks first, and Discard follows it', async () => {
    await typeTitle()
    const link = screen.getByRole('link', { name: 'Application form' })
    expect(follow(link)).toBe(true)
    const followed = vi.fn((event: Event) => event.preventDefault())
    link.addEventListener('click', followed)
    answer('Discard')
    expect(followed).toHaveBeenCalledOnce()
  })

  it('a link opened in a new tab does not ask', async () => {
    await typeTitle()
    expect(follow(screen.getByRole('link', { name: 'Jobs' }), { metaKey: true })).toBe(false)
    expect(asked()).toBeNull()
  })

  it('the browser’s Back asks first, and Discard goes back', async () => {
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {})
    await typeTitle()
    expect(browserBack()).toBe(true)
    answer('Discard')
    expect(go).toHaveBeenCalledExactlyOnceWith(-1)
    expect(browserBack()).toBe(false)
  })

  it('reloading or closing the tab asks first', async () => {
    await typeTitle()
    expect(reloadAsks()).toBe(true)
  })

  it('nothing asks before an edit, or once the edit is undone', async () => {
    await typeTitle('Designer')
    expect(reloadAsks()).toBe(false)
    expect(browserBack()).toBe(false)
    expect(follow(screen.getByRole('link', { name: 'Jobs' }))).toBe(false)
    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]!)
    expect(asked()).toBeNull()
    expect(router.push).toHaveBeenCalledOnce()
  })

  it('saving leaves without asking', async () => {
    await typeTitle()
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/dashboard/jobs?saved=changes'))
    expect(asked()).toBeNull()
    expect(reloadAsks()).toBe(false)
  })

  it('a save that failed still asks', async () => {
    await typeTitle()
    saveFails = true
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
    await screen.findByText('Down')
    expect(reloadAsks()).toBe(true)
  })

  it('a question already open keeps its answer when a save ends', async () => {
    let arrive = () => {}
    saveArrives = new Promise((resolve) => (arrive = resolve))
    await typeTitle()
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
    fireEvent.change(screen.getByDisplayValue('Senior designer'), { target: { value: 'Lead' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]!)
    await act(async () => arrive())
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    answer('Discard')
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/dashboard/jobs')
  })

  it('edits made while it was saving ask before the page moves on', async () => {
    let arrive = () => {}
    saveArrives = new Promise((resolve) => (arrive = resolve))
    await typeTitle()
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
    fireEvent.change(screen.getByDisplayValue('Senior designer'), { target: { value: 'Lead' } })
    await act(async () => arrive())
    await waitFor(() => expect(asked()).toBeTruthy())
    expect(router.push).not.toHaveBeenCalled()
    answer('Keep editing')
    expect(screen.getByDisplayValue('Lead')).toBeTruthy()
  })

  it('a link in the description is text to edit, not a way out', async () => {
    description = '<p>See <a href="https://example.com/">our site</a></p>'
    await typeTitle()
    // jsdom has no isContentEditable.
    const link = screen.getByText('our site')
    Object.defineProperty(link, 'isContentEditable', { value: true })
    expect(follow(link)).toBe(false)
    expect(asked()).toBeNull()
  })

  it('asks again if a discarded link went nowhere', async () => {
    await typeTitle()
    const link = screen.getByRole('link', { name: 'Permissions' })
    link.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(link)
    answer('Discard')
    fireEvent.pointerDown(document.body)
    expect(reloadAsks()).toBe(true)
  })

  it('opening the mail app does not ask', async () => {
    await typeTitle()
    let held: boolean | undefined
    // jsdom fires no beforeunload here, so the address does as the browser reads it.
    const mailto = { toString: () => ((held = reloadAsks()), '#mail') }
    openMail(mailto as string)
    expect(held).toBe(false)
    expect(reloadAsks()).toBe(true)
  })

  it('a published job never asks: its details can’t be saved', async () => {
    status = 'open'
    await typeTitle()
    expect(reloadAsks()).toBe(false)
  })

  it('a new job asks too', async () => {
    address.search = ''
    show(<JobDetailsRoute />)
    expect(reloadAsks()).toBe(false)
    fireEvent.change(await screen.findByPlaceholderText('e.g. Product designer'), {
      target: { value: 'Nurse' },
    })
    expect(reloadAsks()).toBe(true)
  })
})

describe('the application form with edits that are not saved', () => {
  const row = async () => (await screen.findAllByText('Nickname'))[0]!

  it('asks once a question has changed', async () => {
    show(<ApplicationFormRoute />)
    await row()
    expect(reloadAsks()).toBe(false)
    fireEvent.click(screen.getAllByRole('switch')[0]!)
    expect(reloadAsks()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(router.push).not.toHaveBeenCalled()
    answer('Discard')
    expect(router.push).toHaveBeenCalledOnce()
  })

  it('asks while a question is being written', async () => {
    show(<ApplicationFormRoute />)
    await row()
    fireEvent.click(screen.getAllByRole('button', { name: 'Add a question' })[0]!)
    fireEvent.click(await screen.findByRole('button', { name: 'Short text' }))
    expect(reloadAsks()).toBe(true)
  })

  it('saving without an edit moves on, even if the server sends back something else', async () => {
    show(<ApplicationFormRoute />)
    await row()
    fireEvent.click(screen.getByRole('button', { name: 'Save & continue' }))
    await waitFor(() => expect(router.push).toHaveBeenCalledOnce())
    expect(asked()).toBeNull()
  })

  it('saving with a question still open asks before it is lost', async () => {
    show(<ApplicationFormRoute />)
    await row()
    fireEvent.click(document.querySelector('[data-row-cover]')!)
    fireEvent.change(screen.getAllByDisplayValue('Nickname')[0]!, { target: { value: 'Alias' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save & continue' }))
    await waitFor(() => expect(asked()).toBeTruthy())
    expect(router.push).not.toHaveBeenCalled()
  })

  it('opening a question without changing it does not ask', async () => {
    show(<ApplicationFormRoute />)
    await row()
    fireEvent.click(document.querySelector('[data-row-cover]')!)
    expect(reloadAsks()).toBe(false)
    fireEvent.change(screen.getAllByDisplayValue('Nickname')[0]!, { target: { value: 'Alias' } })
    expect(reloadAsks()).toBe(true)
  })
})
