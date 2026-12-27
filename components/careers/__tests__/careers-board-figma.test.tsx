import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { CareersBoard } from '../careers-board'

it('counts every open role, whatever the filters hide (Figma 9346:561611)', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CareersBoard slug="revolut" />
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
