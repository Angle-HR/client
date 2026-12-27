// The server can't know the screen, so its HTML has both sidebars and CSS shows
// the right one. Once the page runs, only that one is left, and it never moves.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import DashboardLayout from '@/app/dashboard/layout'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs',
  useSearchParams: () => new URLSearchParams(),
}))

let narrow = false
let crossed = () => {}

beforeEach(() => {
  fakeFetch(async () => json({ data: {} }))
  window.matchMedia = ((media: string) => ({
    // Only the boundary the CSS uses: any other would leave the wrong sidebar on some screens.
    get matches() {
      return media === '(width < 768px)' && narrow
    },
    media,
    addEventListener: (_: string, listener: () => void) => (crossed = listener),
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
})
afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

const page = () => (
  <QueryClientProvider client={new QueryClient()}>
    <DashboardLayout>
      <p>Page</p>
    </DashboardLayout>
  </QueryClientProvider>
)
const width = (nav: Element) => /w-\[(?:var\(--sidebar-open,)?(49|220)px/.exec(nav.className)?.[1]

it('the server sends the rail for phones and the open sidebar for wider screens', () => {
  const html = document.createElement('div')
  html.innerHTML = renderToString(page())
  const sent = [...html.querySelectorAll('nav')].map((nav) => [
    width(nav),
    nav.parentElement!.className,
  ])
  expect(sent).toEqual([
    ['220', 'contents max-[768px]:hidden'],
    ['49', 'contents min-[768px]:hidden'],
  ])
})

it.each([
  ['a phone', true, '49', '220'],
  ['a wide screen', false, '220', '49'],
])('on %s the sidebar shown first is the one that stays', async (_, phone, first, other) => {
  narrow = phone
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = renderToString(page())
  const shown = [...container.querySelectorAll('nav')].find((nav) => width(nav) === first)!
  await act(async () => void render(page(), { container, hydrate: true }))

  expect(screen.getAllByRole('navigation')).toEqual([shown])
  expect(width(shown)).toBe(first)

  // The toggle and a turned screen change that same sidebar.
  fireEvent.click(screen.getByRole('button', { name: /(Collapse|Expand) sidebar/ }))
  expect(width(shown)).toBe(other)
  narrow = !phone
  act(() => crossed())
  expect(width(shown)).toBe(other)
  narrow = phone
  act(() => crossed())
  expect(width(shown)).toBe(first)
  expect(screen.getAllByRole('navigation')).toEqual([shown])
})
