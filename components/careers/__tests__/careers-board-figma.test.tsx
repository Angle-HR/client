import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { ACME } from '@/lib/__tests__/careers-page-fixture'
import { requests } from '@/lib/requests'

import { CareersBoard } from '../careers-board'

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
