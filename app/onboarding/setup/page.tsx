'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { AuthShell } from '@/components/auth/auth-shell'
import { clearOnboardingDraft } from '@/components/auth/flow-storage'
import { StepSetup } from '@/components/auth/steps/step-setup'
import { BannerSmall } from '@/components/ui'
import { apiStatus, applyApiError } from '@/lib/api-error'
import { signupSubmission } from '@/lib/organization/verification'
import { requests } from '@/lib/requests'

/** The longest the dashboard waits for the company check, which can call a registry. */
const CHECK_WAIT_MS = 6000

/**
 * Sends a new company's sign-up answers for checking: Figma goes from here to
 * the check's result (6039:72198 → 6059:6432), and nothing on the server
 * starts it. Never holds the person up: if it can't be sent, the dashboard
 * offers "Verify your company".
 */
async function startVerification(): Promise<void> {
  try {
    const status = await requests.getOnboardingStatus()
    if (status.account_type !== 'business') return
    const [kyb, countries] = await Promise.all([requests.getKyb(), requests.getCountries()])
    const body = kyb.status === 'not_started' ? signupSubmission(status, countries) : null
    if (body) await requests.submitKyb(body)
  } catch {
    // Said on the dashboard.
  }
}

function OnboardingSetupPage() {
  const router = useRouter()
  const [fallbackError, setFallbackError] = useState<string>()
  const [readyToAnimate, setReadyToAnimate] = useState(false)
  const redirectRef = useRef('/dashboard')
  const startedRef = useRef(false)

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true

    async function finalize() {
      try {
        const result = await requests.completeOnboarding()
        clearOnboardingDraft()
        redirectRef.current = result.redirect_url || '/dashboard'
        await Promise.race([
          startVerification(),
          new Promise((resolve) => window.setTimeout(resolve, CHECK_WAIT_MS)),
        ])
        setReadyToAnimate(true)
      } catch (err) {
        // 409: onboarding was already completed (a reload of this page, or a second
        // tab). Nothing to report; carry on to the dashboard.
        if (apiStatus(err) === 409) {
          setReadyToAnimate(true)
          return
        }
        setFallbackError(applyApiError(err))
      }
    }

    void finalize()
  }, [router])

  return (
    <AuthShell variant="centered">
      <div className="flex flex-col items-center gap-[16px]">
        {fallbackError ? (
          <BannerSmall state="error" outline={false} showCloseButton={false}>
            {fallbackError}
          </BannerSmall>
        ) : (
          <StepSetup
            onDone={
              readyToAnimate
                ? () => {
                    router.push(redirectRef.current)
                  }
                : undefined
            }
          />
        )}
      </div>
    </AuthShell>
  )
}

export default OnboardingSetupPage
