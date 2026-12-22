'use client'

import { useRouter } from 'next/navigation'

import { clearLoginEmail } from '@/components/auth/flow-storage'
import { LoginShell } from '@/components/auth/login-shell'
import { StepLoginSuccess } from '@/components/auth/steps/step-login-success'
import { takeReturnPath } from '@/lib/session'

function LoginSuccessPage() {
  const router = useRouter()

  return (
    <LoginShell hideContact>
      <StepLoginSuccess
        onDone={() => {
          clearLoginEmail()
          router.push(takeReturnPath())
        }}
      />
    </LoginShell>
  )
}

export default LoginSuccessPage
