'use client'

import { useRouter } from 'next/navigation'

import { AuthShell } from '@/components/auth/auth-shell'
import { clearLoginEmail } from '@/components/auth/flow-storage'
import { StepLoginSuccess } from '@/components/auth/steps/step-login-success'
import { takeReturnPath } from '@/lib/session'

function LoginSuccessPage() {
  const router = useRouter()

  return (
    // Figma 3573:180015: in the middle of the page, under a centred logo.
    <AuthShell variant="centered">
      <StepLoginSuccess
        onDone={() => {
          clearLoginEmail()
          router.push(takeReturnPath())
        }}
      />
    </AuthShell>
  )
}

export default LoginSuccessPage
