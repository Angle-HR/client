'use client'

import { useState } from 'react'

import { ArrowRightIcon } from '@/components/auth/icons'
import {
  BannerSmall,
  FlowButton,
  OTPInput,
  TextArrow,
  TextButton,
  type OTPInputState,
} from '@/components/ui'
import { codeWaitMessage } from '@/lib/api-error'
import { countdownText, useCountdown } from '@/lib/use-countdown'

const OTP_LENGTH = 6

interface StepLoginVerifyProps {
  email: string
  /** Seconds left on the code that was just sent. */
  ttlSeconds: number
  /** Submit a code. Resolves to a message to show, or undefined when accepted. */
  onVerify: (code: string) => Promise<string | undefined>
  /** Seconds until a new code may be requested. */
  resendInSeconds?: number
  /**
   * Ask for a fresh code. `expiresIn` is the new code's lifetime (null when
   * none was sent, as when rate limited); `resendIn` is the cooldown to show.
   */
  onResend: () => Promise<{ expiresIn: number | null; resendIn: number }>
  onBack: () => void
}

function StepLoginVerify({
  email,
  ttlSeconds,
  resendInSeconds = 0,
  onVerify,
  onResend,
  onBack,
}: StepLoginVerifyProps) {
  const [code, setCode] = useState('')
  const [secondsLeft, setSecondsLeft] = useCountdown(ttlSeconds)
  const [otpState, setOtpState] = useState<OTPInputState>('rest')
  const [errorText, setErrorText] = useState<string>()
  const [resendBanner, setResendBanner] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [resendCooldown, setResendCooldown] = useCountdown(resendInSeconds)
  const [resending, setResending] = useState(false)
  // A resend was refused for now. The message follows the resend countdown, so
  // its number drops each second, and goes when that reaches 0 (Not in Figma).
  const [waitNotice, setWaitNotice] = useState(false)

  const canResend = resendCooldown <= 0 && !resending
  const expired = secondsLeft <= 0
  const waitText = waitNotice && resendCooldown > 0 ? codeWaitMessage(resendCooldown) : undefined
  const shownError = errorText ?? waitText

  async function handleResend() {
    if (!canResend) return
    setResending(true)
    setOtpState('rest')
    setErrorText(undefined)
    setWaitNotice(false)
    try {
      const result = await onResend()
      setResendCooldown(result.resendIn)
      if (result.expiresIn !== null) {
        setCode('')
        setSecondsLeft(result.expiresIn)
        setResendBanner(true)
      } else {
        setWaitNotice(true)
      }
    } catch {
      setOtpState('error')
      setErrorText('Could not send a new code. Please try again.')
    } finally {
      setResending(false)
    }
  }

  async function verify(value: string) {
    if (submitting) return
    setWaitNotice(false)
    if (expired) {
      setOtpState('error')
      setErrorText('Verification timed out. Request a new code.')
      return
    }
    if (value.length !== OTP_LENGTH) {
      setOtpState('error')
      setErrorText('Please enter the full verification code.')
      return
    }

    setSubmitting(true)
    setErrorText(undefined)
    const message = await onVerify(value)
    setSubmitting(false)

    if (message) {
      setOtpState('error')
      setErrorText(message)
      return
    }
    setOtpState('success')
  }

  return (
    <div className="flex w-full flex-col gap-[32px]">
      <header className="flex w-full max-w-[360px] flex-col gap-[20px]">
        <h1 className="text-heading-4 font-semibold leading-39_7 text-text-primary">
          Check your email
        </h1>
        <p className="text-body-l font-medium leading-21 text-text-secondary">
          We&apos;ve sent you a temporary login code. Please check your inbox at{' '}
          <span className="text-text-primary">{email}</span>
        </p>
      </header>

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
          state={waitText && !errorText ? 'error' : otpState}
          helperText={
            shownError
              ? undefined
              : expired
                ? 'Verification timed out. Request a new code.'
                : `Expires in ${countdownText(secondsLeft)}`
          }
          helperState={expired ? 'info' : 'neutral'}
          errorText={shownError}
          autoSubmit={false}
          onChange={(next) => {
            setCode(next)
            if (otpState !== 'rest' || errorText || waitNotice) {
              setOtpState('rest')
              setErrorText(undefined)
              setWaitNotice(false)
            }
          }}
        />

        <p className="flex flex-wrap items-center gap-[2px] text-body-s font-medium leading-19_5 text-text-secondary">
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
                Request a new code <TextArrow />
              </>
            )}
          </TextButton>
        </p>

        <div className="flex flex-col gap-[8px]">
          <FlowButton
            type="submit"
            variant="primary"
            size="md"
            className="w-full"
            disabled={submitting}
            iconSuffix={<ArrowRightIcon />}
          >
            {submitting ? 'Verifying...' : 'Continue with login code'}
          </FlowButton>
          <FlowButton
            type="button"
            variant="tertiary"
            size="md"
            className="w-full"
            onClick={onBack}
          >
            Back
          </FlowButton>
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

export { StepLoginVerify }
