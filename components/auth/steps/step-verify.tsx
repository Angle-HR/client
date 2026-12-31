'use client'

import { useMemo, useState } from 'react'

import { ArrowRightIcon, PencilIcon } from '@/components/auth/icons'
import { LegalLink } from '@/components/auth/legal-link'
import {
  BannerSmall,
  FlowButton,
  IconButton,
  OTPInput,
  TextArrow,
  TextButton,
  type OTPInputState,
} from '@/components/ui'
import {
  applyApiError,
  codeWaitMessage,
  getRetryAfterSeconds,
  verificationCodeError,
} from '@/lib/api-error'
import {
  clearVerificationSession,
  getCodeExpiresAt,
  getResendAvailableAt,
  getVerificationSessionId,
  setVerificationSession,
} from '@/lib/auth-session'
import { PRIVACY_POLICY_URL } from '@/lib/legal'
import { useResendVerification, useVerifyEmail } from '@/lib/mutations'
import { countdownText, useCountdown } from '@/lib/use-countdown'

import type { AuthSessionData } from '@/lib/types'

const OTP_LENGTH = 6
const DEFAULT_TTL_SECONDS = 300

interface StepVerifyProps {
  email: string
  onEditEmail: () => void
  onVerified: (session: AuthSessionData) => void
}

function secondsUntil(timestamp: number | null, fallbackSeconds: number) {
  if (!timestamp) return fallbackSeconds
  return Math.max(0, Math.ceil((timestamp - Date.now()) / 1000))
}

function StepVerify({ email, onEditEmail, onVerified }: StepVerifyProps) {
  const verifyEmail = useVerifyEmail()
  const resendVerification = useResendVerification()

  const [code, setCode] = useState('')
  // The stored deadlines depend on the clock, so they are read after mount:
  // reading them during render would differ between the server HTML and the
  // first client render (a hydration mismatch).
  const [secondsLeft, setSecondsLeft] = useCountdown(DEFAULT_TTL_SECONDS, () =>
    secondsUntil(getCodeExpiresAt(), DEFAULT_TTL_SECONDS),
  )
  const [resendCooldown, setResendCooldown] = useCountdown(0, () =>
    secondsUntil(getResendAvailableAt(), 0),
  )
  const [otpState, setOtpState] = useState<OTPInputState>('rest')
  const [errorText, setErrorText] = useState<string>()
  const [fallbackError, setFallbackError] = useState<string>()
  // A resend was refused for now. The banner follows the resend countdown, so
  // its number drops each second, and goes when that reaches 0 (Not in Figma).
  const [waitNotice, setWaitNotice] = useState(false)
  const [resendBanner, setResendBanner] = useState(false)

  const expired = secondsLeft <= 0
  const canResend = resendCooldown <= 0 && !resendVerification.isPending
  const bannerError =
    fallbackError ??
    (waitNotice && resendCooldown > 0 ? codeWaitMessage(resendCooldown) : undefined)

  const sessionId = useMemo(() => getVerificationSessionId(), [])

  function resetCode() {
    setCode('')
    setOtpState('rest')
    setErrorText(undefined)
  }

  async function handleResend() {
    if (!sessionId || !canResend) return
    setFallbackError(undefined)
    setWaitNotice(false)
    try {
      const result = await resendVerification.mutateAsync({
        verification_session_id: sessionId,
      })
      setVerificationSession(result)
      resetCode()
      setSecondsLeft(result.code_expires_in_seconds)
      setResendCooldown(result.resend_available_in_seconds)
      setResendBanner(true)
    } catch (err) {
      // Rate limited: run the countdown from the server's remaining time.
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter) {
        setResendCooldown(retryAfter)
        setWaitNotice(true)
        return
      }
      setFallbackError(applyApiError(err))
    }
  }

  async function verify(value: string) {
    setFallbackError(undefined)
    setWaitNotice(false)

    if (!sessionId) {
      setOtpState('error')
      setErrorText('Verification session expired. Please sign up again.')
      return
    }

    if (expired) {
      setOtpState('error')
      setErrorText('Verification timed out. Request a new code.')
      return
    }

    if (value.length !== OTP_LENGTH) {
      setErrorText('Please enter the full verification code.')
      setOtpState('error')
      return
    }

    try {
      const session = await verifyEmail.mutateAsync({
        code: value,
        verification_session_id: sessionId,
      })
      clearVerificationSession()
      setOtpState('success')
      setErrorText(undefined)
      onVerified(session)
    } catch (err) {
      setOtpState('error')
      setErrorText(verificationCodeError(err))
    }
  }

  const helperText = expired
    ? 'Verification timed out. Request a new code.'
    : `Expires in ${countdownText(secondsLeft)}`

  const helperState = expired ? 'info' : 'neutral'
  const resendLabel =
    expired || secondsLeft < DEFAULT_TTL_SECONDS * 0.6 ? 'Request a new code' : 'Resend email'

  return (
    <div className="flex w-full flex-col gap-[32px]">
      <header className="relative flex w-full max-w-[360px] flex-col gap-[20px]">
        <h1 className="text-heading-4 font-semibold leading-39_7 text-text-primary">
          Verify your email
        </h1>
        <div className="text-body-l font-medium leading-21 text-text-secondary">
          <p>We sent a verification code to</p>
          <p className="inline-flex max-w-full items-center gap-[2px]">
            <span className="truncate">{email}</span>
            <IconButton
              type="button"
              variant="tertiary"
              size="sm"
              aria-label="Edit email"
              icon={<PencilIcon />}
              onClick={onEditEmail}
            />
          </p>
        </div>
      </header>

      {bannerError ? (
        <BannerSmall
          state="error"
          outline={false}
          showCloseButton
          onClose={() => {
            setFallbackError(undefined)
            setWaitNotice(false)
          }}
        >
          {bannerError}
        </BannerSmall>
      ) : null}

      <form
        className="flex w-full flex-col gap-[24px]"
        onSubmit={(event) => {
          event.preventDefault()
          void verify(code)
        }}
      >
        <OTPInput
          length={OTP_LENGTH}
          label="Verification Code"
          value={code}
          state={otpState}
          helperText={errorText ? undefined : helperText}
          helperState={helperState}
          errorText={errorText}
          autoSubmit={false}
          onChange={(next) => {
            setCode(next)
            if (otpState !== 'rest' || errorText) {
              setOtpState('rest')
              setErrorText(undefined)
            }
          }}
        />

        <div className="flex flex-col gap-[24px]">
          <FlowButton
            type="submit"
            variant="primary"
            size="md"
            className="w-full"
            loading={verifyEmail.isPending}
            iconSuffix={<ArrowRightIcon />}
          >
            Continue
          </FlowButton>

          <p className="flex flex-wrap items-center justify-start gap-[2px] text-body-s font-medium leading-19_5 text-text-secondary">
            <span>Didn&apos;t receive the code?</span>
            <TextButton
              type="button"
              size="md"
              bold
              disabled={!canResend}
              onClick={() => void handleResend()}
            >
              {resendCooldown > 0 ? (
                `Resend in ${resendCooldown < 60 ? `${resendCooldown}s` : countdownText(resendCooldown)}`
              ) : (
                <>
                  {resendLabel} <TextArrow />
                </>
              )}
            </TextButton>
          </p>
        </div>

        {resendBanner ? (
          <BannerSmall
            state="success"
            outline={false}
            showCloseButton
            onClose={() => setResendBanner(false)}
            className="w-fit max-w-full"
          >
            We&apos;ve sent a new verification code.
          </BannerSmall>
        ) : null}
      </form>
    </div>
  )
}

function VerifyFooter() {
  return (
    <p className="text-body-xs leading-19_2 text-text-secondary">
      By verifying your email you agree to receive communications from Open HR about our products
      and services. You can unsubscribe at any time using the link in our emails. Learn more about
      how we handle your data in our{' '}
      <LegalLink href={PRIVACY_POLICY_URL}>privacy policy.</LegalLink>
    </p>
  )
}

export { StepVerify, VerifyFooter }
