// While a new code can't be requested yet, each screen says how long to wait,
// and the number counts down to 0, where the message goes.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import LoginPasswordPage from '@/app/login/password/page'
import { setLoginEmail } from '@/components/auth/flow-storage'
import { StepLoginVerify } from '@/components/auth/steps/step-login-verify'
import { StepVerify } from '@/components/auth/steps/step-verify'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'
import { setVerificationSession } from '@/lib/auth-session'

import type { ReactNode } from 'react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/login/password',
  useSearchParams: () => new URLSearchParams(),
}))

const withQuery = (node: ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>
)

/** The API's answer when a code was asked for too soon. */
const tooSoon = (seconds: number) =>
  json(
    {
      error: {
        code: 'verification_rate_limited',
        message: 'rate limited',
        details: { retry_after_seconds: seconds },
      },
    },
    429,
  )

const waitText = (seconds: number) => `Please wait for ${seconds}s before requesting another code.`

/** Lets requests settle and timers due by then run. */
async function pass(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

/** One second at a time: the countdown schedules each tick after it renders. */
async function seconds(count: number) {
  for (let i = 0; i < count; i++) await pass(1000)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-16T09:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  window.sessionStorage.clear()
})

describe('password screen: Email sign-in code, asked for too soon', () => {
  it('counts the wait down and clears it at 0', async () => {
    setLoginEmail('sam@example.com')
    fakeFetch(() => tooSoon(13))
    render(withQuery(<LoginPasswordPage />))

    fireEvent.click(screen.getByRole('button', { name: 'Email sign-in code' }))
    await pass(0)
    expect(screen.getByText(waitText(13))).toBeInTheDocument()

    await seconds(1)
    expect(screen.getByText(waitText(12))).toBeInTheDocument()
    expect(screen.queryByText(waitText(13))).not.toBeInTheDocument()

    await seconds(12)
    expect(screen.queryByText(/before requesting another code/)).not.toBeInTheDocument()
  })
})

describe('sign-in code screen: Request a new code, refused for now', () => {
  it('counts the wait down with the resend timer and clears the error at 0', async () => {
    const onResend = vi.fn().mockResolvedValue({ expiresIn: null, resendIn: 13 })
    render(
      <StepLoginVerify
        email="sam@example.com"
        ttlSeconds={300}
        onVerify={vi.fn()}
        onResend={onResend}
        onBack={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Request a new code →' }))
    await pass(0)
    expect(screen.getByText(waitText(13))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resend in 13s' })).toBeDisabled()

    await seconds(1)
    expect(screen.getByText(waitText(12))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resend in 12s' })).toBeInTheDocument()

    await seconds(12)
    expect(screen.queryByText(/before requesting another code/)).not.toBeInTheDocument()
    // Back to the code's own helper line, not an empty error.
    expect(screen.getByText(/^Expires in \d+ Secs$/)).toBeInTheDocument()
  })

  it('typing a code clears the wait message', async () => {
    const onResend = vi.fn().mockResolvedValue({ expiresIn: null, resendIn: 13 })
    render(
      <StepLoginVerify
        email="sam@example.com"
        ttlSeconds={300}
        onVerify={vi.fn()}
        onResend={onResend}
        onBack={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Request a new code →' }))
    await pass(0)
    expect(screen.getByText(waitText(13))).toBeInTheDocument()

    fireEvent.change(screen.getAllByRole('textbox')[0]!, { target: { value: '1' } })
    expect(screen.queryByText(/before requesting another code/)).not.toBeInTheDocument()
  })
})

describe('sign-up code screen: resend, refused for now', () => {
  it('counts the banner down with the resend timer and removes it at 0', async () => {
    setVerificationSession({
      email: 'sam@example.com',
      verification_session_id: 'vs_1',
      code_expires_in_seconds: 300,
      resend_available_in_seconds: 0,
    })
    fakeFetch(() => tooSoon(13))
    render(
      withQuery(<StepVerify email="sam@example.com" onEditEmail={vi.fn()} onVerified={vi.fn()} />),
    )
    await pass(0)

    fireEvent.click(screen.getByRole('button', { name: 'Resend email →' }))
    await pass(0)
    expect(screen.getByText(waitText(13))).toBeInTheDocument()

    await seconds(1)
    expect(screen.getByText(waitText(12))).toBeInTheDocument()

    await seconds(12)
    expect(screen.queryByText(/before requesting another code/)).not.toBeInTheDocument()
  })
})
