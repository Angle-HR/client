// "Logging you in…" sits in the middle of the page, not where the forms start.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import LoginSuccessPage from '@/app/login/success/page'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

afterEach(cleanup)

it('centres the loading bar, with equal space above and below', () => {
  const { container } = render(<LoginSuccessPage />)
  const main = screen.getByRole('progressbar', { name: 'Logging you in' }).closest('main')
  expect(main).toHaveClass('flex-1', 'items-center', 'justify-center')
  expect(main?.className).not.toMatch(/pt-/)
  // 32px and the 24px header above, 56px below.
  expect(container.firstElementChild).toHaveClass('pt-[32px]', 'pb-[56px]')
  expect(container.querySelector('header')).toHaveClass('h-[24px]', 'justify-center')
})
