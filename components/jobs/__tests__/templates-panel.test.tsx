import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { TemplatesPanel } from '@/components/jobs/templates/templates-panel'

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

afterEach(cleanup)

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
})
