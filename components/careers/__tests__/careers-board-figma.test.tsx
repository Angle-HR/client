import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ACME } from '@/lib/__tests__/careers-page-fixture'
import { requests } from '@/lib/requests'

import { CareersBoard } from '../careers-board'

import type { CareersPage, CareersRole } from '@/lib/careers/types'

afterEach(cleanup)

it('counts every open role, whatever the filters hide (Figma 9346:561611)', async () => {
  vi.spyOn(requests, 'getCareersPage').mockResolvedValue(ACME)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CareersBoard slug="acme" />
    </QueryClientProvider>,
  )
  const heading = await screen.findByRole('heading', { name: /Open roles/ })
  const all = screen.getAllByRole('listitem').length
  expect(heading.textContent).toBe(`Open roles(${all})`)

  fireEvent.click(screen.getByRole('checkbox', { name: 'Remote only' }))
  expect(screen.getAllByRole('listitem').length).toBeLessThan(all)
  expect(heading.textContent).toBe(`Open roles(${all})`)

  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(all)
})

describe('what a company’s own jobs can bring that Figma doesn’t draw', () => {
  const [first, second] = ACME.roles as [CareersRole, CareersRole]
  async function show(page: Partial<CareersPage>) {
    vi.spyOn(requests, 'getCareersPage').mockResolvedValue({ ...ACME, ...page })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CareersBoard slug="acme" />
      </QueryClientProvider>,
    )
    await screen.findByRole('heading', { name: /Open roles/ })
  }
  const headings = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent)

  it('no open roles: says so, with nothing to filter', async () => {
    await show({ roles: [] })
    expect(screen.getByText('There are no open roles right now.')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Filter roles' })).toBeNull()
  })

  it('a role with no team comes last, under Other roles', async () => {
    await show({ roles: [{ ...first, team: '' }, second] })
    expect(headings()).toEqual([`${second.team}(1)`, 'Other roles(1)'])
  })

  it('no role has a team: no heading is needed', async () => {
    await show({ roles: [{ ...first, team: '' }] })
    expect(headings()).toEqual([])
    expect(screen.getByRole('link', { name: new RegExp(first.title) })).toHaveAttribute(
      'href',
      `/company/acme/jobs/${first.id}`,
    )
  })

  it('leaves out what the role doesn’t say', async () => {
    await show({ roles: [{ ...first, location: undefined, workplace: '', employmentType: '' }] })
    expect(screen.getByRole('link').textContent).toBe(first.title + first.team)
  })
})
