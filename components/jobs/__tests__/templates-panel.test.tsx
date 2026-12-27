import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { TemplatesPanel } from '@/components/jobs/templates/templates-panel'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'

import type { JobTemplate } from '@/lib/jobs/templates'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs',
  useSearchParams: () => new URLSearchParams('tab=templates'),
}))

const ME = { id: 'u-me', name: 'Justus', colour: 'blue' as const }

// Most recently used first, which is the order the panel lists them in.
const TEMPLATES: JobTemplate[] = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'].map(
  (title, index) => ({
    id: `t${index + 1}`,
    title,
    department: 'Design',
    employmentType: 'Part-time',
    createdBy: ME,
    visibility: 'Everyone',
    timesUsed: 1,
    lastUsedAt: `2026-12-${String(20 - index).padStart(2, '0')}`,
    pinned: false,
    ownedByMe: true,
  }),
)

vi.mock('@/lib/queries', () => ({
  useJobTemplates: () => ({ data: TEMPLATES, isPending: false }),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <TemplatesPanel view="list" search="" />
    </QueryClientProvider>,
  )
}

const box = (title: string) => screen.getByRole('checkbox', { name: `Select ${title}` })
const ticked = () =>
  TEMPLATES.filter((t) => (box(t.title) as HTMLInputElement).checked).map((t) => t.title)

describe('the Templates panel', () => {
  it('Shift-click ticks the run from the last ticked template, as on Jobs', () => {
    renderPanel()
    fireEvent.click(box('Alpha'))
    fireEvent.click(box('Delta'), { shiftKey: true })
    expect(ticked()).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta'])
  })

  it('a plain click after a run toggles one, and the next Shift-click starts from it', () => {
    renderPanel()
    fireEvent.click(box('Alpha'))
    fireEvent.click(box('Bravo'), { shiftKey: true })
    fireEvent.click(box('Echo'))
    fireEvent.click(box('Charlie'), { shiftKey: true })
    expect(ticked()).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'])
  })
  describe('the row menu', () => {
    const rightClick = (title: string) => {
      const row = screen
        .getByRole('checkbox', { name: `Select ${title}` })
        .closest('tr, [role="row"]')
      fireEvent.contextMenu(row as HTMLElement, { clientX: 200, clientY: 200 })
    }
    const items = (name: string) =>
      within(screen.getByRole('listbox', { name }))
        .getAllByRole('option')
        .map((option) => option.textContent?.trim())

    it('on one template it has every action', () => {
      renderPanel()
      rightClick('Bravo')
      expect(items('Actions for Bravo')).toEqual([
        'Use',
        'Edit',
        'Rename',
        'Duplicate',
        'Pin',
        'Export',
        'Delete',
      ])
    })

    it('on a row of a multi-selection it drops Use, Edit and Rename and names the count', () => {
      renderPanel()
      fireEvent.click(box('Alpha'))
      fireEvent.click(box('Charlie'), { shiftKey: true })
      rightClick('Bravo')
      expect(items('Actions for 3 templates')).toEqual(['Duplicate', 'Pin', 'Export', 'Delete'])
    })

    it('on a row outside the selection it is that one row’s menu', () => {
      renderPanel()
      fireEvent.click(box('Alpha'))
      fireEvent.click(box('Bravo'))
      rightClick('Echo')
      expect(items('Actions for Echo')).toContain('Use')
    })

    it('one ticked row is not a bulk selection', () => {
      renderPanel()
      fireEvent.click(box('Alpha'))
      rightClick('Alpha')
      expect(items('Actions for Alpha')).toContain('Rename')
    })

    it('Pin offers Undo, which unpins only what it pinned', async () => {
      const calls = fakeFetch(async () => json({ data: {} }))
      renderPanel()
      fireEvent.click(box('Alpha'))
      fireEvent.click(box('Bravo'))
      rightClick('Alpha')
      fireEvent.click(screen.getByRole('option', { name: 'Pin' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
      await waitFor(() => expect(calls.filter((c) => c.method === 'patch')).toHaveLength(4))
      const sent = calls
        .filter((c) => c.method === 'patch')
        .map((c) => [c.url.split('/').pop(), sentJson<{ pinned: boolean }>(c).pinned])
      expect(sent).toEqual([
        ['t1', true],
        ['t2', true],
        ['t1', false],
        ['t2', false],
      ])
    })
  })
})
