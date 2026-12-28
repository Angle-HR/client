'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent } from 'react'

import { VerificationView } from '@/components/organization/verification-view'
import { useOpenVerification } from '@/components/verification/verification-provider'
import { useKyb } from '@/lib/queries'

/**
 * Where "Unverified account can't post job" and the emails lead. An
 * individual's review has its page here. A company's verification is drawn as
 * pop-ups over the dashboard (Figma 6039:71863), so this opens the one it
 * needs there.
 */
export default function VerificationPage() {
  const router = useRouter()
  const kyb = useKyb()
  const openVerification = useOpenVerification()
  const company = kyb.data !== undefined && kyb.data.kind !== 'individual'

  const showCompany = useEffectEvent(() => {
    openVerification()
    router.replace('/dashboard')
  })
  useEffect(() => {
    if (company) showCompany()
  }, [company])

  return company ? null : <VerificationView />
}
