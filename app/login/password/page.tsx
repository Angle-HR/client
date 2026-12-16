'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { getLoginEmail, setLoginEmail, setSignupEmail } from '@/components/auth/flow-storage'
import { LoginLegalFooter, LoginShell } from '@/components/auth/login-shell'
import {
  StepLoginPassword,
  type LoginPasswordValues,
} from '@/components/auth/steps/step-login-password'
import { useLoginEmail } from '@/components/auth/use-flow-storage'
import {
  apiStatus,
  applyApiError,
  codeWaitMessage,
  formatWait,
  getApiError,
  getApiErrorDetails,
  getRetryAfterSeconds,
} from '@/lib/api-error'
import { landAfterLogin, setLoginOtpSession, setVerificationSession } from '@/lib/auth-session'
import { useLogin, useRequestLoginOtp } from '@/lib/mutations'
import { useCountdown } from '@/lib/use-countdown'

import type { AuthSignupData } from '@/lib/types'

function LoginPasswordPage() {
  const router = useRouter()
  const login = useLogin()
  const requestLoginOtp = useRequestLoginOtp()
  const email = useLoginEmail()
  const [formError, setFormError] = useState<string>()
  // Seconds left before another email code can be asked for. The message counts
  // down with it and goes when it reaches 0 (Not in Figma).
  const [codeWait, setCodeWait] = useCountdown(0)
  const shownError = formError ?? (codeWait > 0 ? codeWaitMessage(codeWait) : undefined)

  // Reached directly, with no email captured upstream — send them back to start.
  // Reads storage rather than the hook value: on a fresh page load the first
  // commit still holds the server snapshot (''), which would bounce a visitor
  // who does have an email stored.
  useEffect(() => {
    if (!getLoginEmail()) router.replace('/login')
  }, [router])

  async function handleSignIn(values: LoginPasswordValues) {
    setLoginEmail(values.email)
    setFormError(undefined)
    setCodeWait(0)

    try {
      // Either a session or a TOTP challenge; landAfterLogin notes whichever
      // came back and answers with the next route.
      const result = await login.mutateAsync({
        email: values.email,
        password: values.password,
      })
      router.push(landAfterLogin(result))
    } catch (err) {
      const apiError = getApiError(err)
      const details = getApiErrorDetails(err)

      // Valid credentials but unverified email → resume verification.
      if (apiStatus(err) === 403) {
        const sessionId =
          typeof details?.verification_session_id === 'string'
            ? details.verification_session_id
            : undefined
        const codeExpires =
          typeof details?.code_expires_in_seconds === 'number'
            ? details.code_expires_in_seconds
            : 300
        const resendIn =
          typeof details?.resend_available_in_seconds === 'number'
            ? details.resend_available_in_seconds
            : 30

        if (sessionId) {
          const session: AuthSignupData = {
            email: values.email,
            verification_session_id: sessionId,
            code_expires_in_seconds: codeExpires,
            resend_available_in_seconds: resendIn,
          }
          setVerificationSession(session)
          setSignupEmail(values.email)
          router.push('/verify')
          return
        }
      }

      // Unverified account signing in again inside the resend cooldown: the 429
      // carries the live session, so resume the code page with its countdown.
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter && typeof details?.verification_session_id === 'string') {
        setVerificationSession({
          email: values.email,
          verification_session_id: details.verification_session_id,
          code_expires_in_seconds: 300,
          resend_available_in_seconds: retryAfter,
        })
        setSignupEmail(values.email)
        router.push('/verify')
        return
      }
      if (retryAfter) {
        setFormError(`Please wait ${formatWait(retryAfter)} before trying again.`)
        return
      }

      setFormError(
        applyApiError(err, undefined, {}, apiError?.message || 'Incorrect email or password'),
      )
    }
  }

  async function handleEmailCode() {
    setFormError(undefined)
    setCodeWait(0)
    try {
      const session = await requestLoginOtp.mutateAsync({ email })
      setLoginOtpSession(session)
      router.push('/login/verify')
    } catch (err) {
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) {
        setCodeWait(retryAfter)
        return
      }
      setFormError(applyApiError(err))
    }
  }

  if (!email) {
    return null
  }

  return (
    <LoginShell footer={<LoginLegalFooter />}>
      <StepLoginPassword
        defaultEmail={email}
        formError={shownError}
        submitting={login.isPending}
        onSignIn={handleSignIn}
        onEmailCode={handleEmailCode}
        onBack={() => router.push('/login')}
      />
    </LoginShell>
  )
}

export default LoginPasswordPage
