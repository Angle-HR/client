// Bugs fixed in screens, each turned into a property (see
// fixed-bugs.property.test.ts for the rest). Rendering is slower than calling
// a function, so these run fewer times.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import SignupPage from '@/app/signup/page'
import { getSignupEmail, setSignupEmail } from '@/components/auth/flow-storage'
import { StepVerify } from '@/components/auth/steps/step-verify'
import {
  FileUploadedItem,
  type FileUploadedItemState,
} from '@/components/ui/file-upload/file-uploaded-item'
import { clearVerificationSession, setVerificationSession } from '@/lib/auth-session'
import { AWKWARD, forAll, gen } from '@/lib/testing/property'

import type { ReactNode } from 'react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/signup',
  useSearchParams: () => new URLSearchParams(),
}))

const withQuery = (node: ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>
)

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  window.sessionStorage.clear()
})

describe('0a40904: an upload shows a whole percentage from 0 to 100, and 100 once done', () => {
  it('whatever progress number it is given', () => {
    forAll(
      gen.record({
        state: gen.oneOf<FileUploadedItemState>('loading', 'success', 'error'),
        progress: gen.frequency<number | undefined>(
          [4, gen.int(-50, 150)],
          [2, gen.map(gen.int(0, 10_000), (n) => n / 100)],
          [1, gen.oneOf(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)],
          [1, gen.constant(undefined)],
        ),
      }),
      ({ state, progress }) => {
        cleanup()
        render(
          <FileUploadedItem
            fileName="Resume.pdf"
            fileType="pdf"
            state={state}
            progress={progress}
          />,
        )
        const now = Number(screen.getByRole('progressbar').getAttribute('aria-valuenow'))
        const percent = screen.queryByText(/%$/)?.textContent
        expect(Number.isInteger(now), `aria-valuenow ${now}`).toBe(true)
        expect(now).toBeGreaterThanOrEqual(0)
        expect(now).toBeLessThanOrEqual(100)
        if (state === 'error') {
          // An error shows Retry where the percentage was.
          expect(percent).toBeUndefined()
          return
        }
        expect(percent).toBe(`${now}%`)
        if (state === 'success') expect(now).toBe(100)
      },
      { runs: 150, shrinks: 100 },
    )
  })
})

describe('6a2d181: the verify step renders the same before hydration whatever the clock says', () => {
  it('the first render ignores the stored deadlines and the time', () => {
    const props = { email: 'jo@example.com', onEditEmail: () => {}, onVerified: () => {} }
    const empty = renderToString(withQuery(<StepVerify {...props} />))
    forAll(
      gen.record({
        sentAt: gen.int(0, 4_000_000_000_000),
        expiresIn: gen.int(-600, 3600),
        resendIn: gen.int(-600, 600),
        readAfter: gen.int(0, 7200),
      }),
      ({ sentAt, expiresIn, resendIn, readAfter }) => {
        vi.useFakeTimers({ toFake: ['Date'] })
        window.sessionStorage.clear()
        vi.setSystemTime(sentAt)
        setVerificationSession({
          verification_session_id: 'vs_1',
          email: props.email,
          code_expires_in_seconds: expiresIn,
          resend_available_in_seconds: resendIn,
        } as Parameters<typeof setVerificationSession>[0])
        vi.setSystemTime(sentAt + readAfter * 1000)
        const html = renderToString(withQuery(<StepVerify {...props} />))
        clearVerificationSession()
        vi.useRealTimers()
        expect(html).toBe(empty)
      },
      { runs: 60, shrinks: 100 },
    )
  })
})

function asEmailField(text: string): string {
  const input = document.createElement('input')
  input.type = 'email'
  input.value = text
  return input.value
}

describe('5ac3598: back from "Edit email", the signup form still has the address', () => {
  const email = gen.map(
    gen.tuple(gen.text(16), gen.text(10, [...'abcdefghij', ...AWKWARD])),
    // Only what an email field could have held (it drops line breaks and outer
    // spaces), as that is all the form can have saved. The browser decides.
    ([local, domain]) => asEmailField(`${local || 'jo'}@${domain || 'example'}.com`),
  )

  it('the address is stored as typed', () => {
    forAll(email, (address) => {
      setSignupEmail(address)
      expect(getSignupEmail()).toBe(address)
    })
  })

  it('the signup page opens with the stored address in the email field', () => {
    forAll(
      email,
      (address) => {
        cleanup()
        setSignupEmail(address)
        render(withQuery(<SignupPage />))
        const field = screen.getByLabelText('Email address') as HTMLInputElement
        const value = field.value
        cleanup()
        expect(value).toBe(address)
      },
      { runs: 40, shrinks: 100 },
    )
  })
})
