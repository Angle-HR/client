'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { setLoginEmail } from '@/components/auth/flow-storage'
import { LoginLegalFooter, LoginShell } from '@/components/auth/login-shell'
import { StepLoginEmail, type LoginEmailValues } from '@/components/auth/steps/step-login-email'
import { useLoginEmail } from '@/components/auth/use-flow-storage'
import { sessionExpired } from '@/lib/session'

function LoginPage() {
  const router = useRouter()
  const defaultEmail = useLoginEmail()
  // False when the page is loaded afresh, so the server's page and the first render agree.
  const [expired] = useState(sessionExpired)

  function handleContinue(values: LoginEmailValues) {
    setLoginEmail(values.email)
    router.push('/login/password')
  }

  return (
    <LoginShell footer={<LoginLegalFooter />}>
      <StepLoginEmail defaultEmail={defaultEmail} expired={expired} onContinue={handleContinue} />
    </LoginShell>
  )
}

export default LoginPage
