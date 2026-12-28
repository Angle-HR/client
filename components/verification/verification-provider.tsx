'use client'

import { useQueryClient } from '@tanstack/react-query'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'

import {
  VerificationDialog,
  type VerificationNote,
} from '@/components/dashboard/verification-dialog'
import { BannerSmall, Toaster } from '@/components/ui'
import {
  signupDetails,
  verificationFailure,
  type VerificationFormMode,
  type VerificationState,
} from '@/lib/organization/verification'
import { useCountries, useOnboardingStatus } from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { VERIFICATION_WAITING } from '@/lib/storage-keys'

import { CompanyInactiveDialogs } from './company-inactive-dialogs'
import { ReverificationDialog } from './reverification-dialog'

import type { ApiKybState } from '@/lib/organization/api-types'
import type { SignOutNotice } from '@/lib/session'

/** As long as the dashboard's other banners stay (job-toast.tsx). */
const VERIFIED_BANNER_MS = 6000

const VerificationContext = createContext<() => boolean>(() => false)

/**
 * Opens what the account's verification needs now: the form, or the note that
 * it's in progress. False when there was nothing to open.
 */
function useOpenVerification(): () => boolean {
  return use(VerificationContext)
}

/** Remembers whose check hadn't passed yet, so passing can be announced on a later visit. */
function readWaiting(): string | null {
  try {
    return window.localStorage.getItem(VERIFICATION_WAITING)
  } catch {
    return null
  }
}
function writeWaiting(userId: string | null): void {
  try {
    if (userId) window.localStorage.setItem(VERIFICATION_WAITING, userId)
    else window.localStorage.removeItem(VERIFICATION_WAITING)
  } catch {
    // Storage blocked: the banner then only shows if it passes while the page is open.
  }
}

interface VerificationProviderProps {
  state: VerificationState
  /** The API's answer behind `state`; undefined while it loads or when it can't be read. */
  kyb: ApiKybState | undefined
  userId: string | undefined
  onSignOut: (why?: SignOutNotice) => void
  children: ReactNode
}

/** The pop-ups and the banner of Figma's "Business Verification and reverification" (6039:71863). */
function VerificationProvider({
  state,
  kyb,
  userId,
  onSignOut,
  children,
}: VerificationProviderProps) {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<VerificationFormMode>('try-again')
  const [formOpen, setFormOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [note, setNote] = useState<VerificationNote>('in-progress')
  const [verified, setVerified] = useState(false)

  const needsForm = state === 'failed' || state === 'not-started'
  const status = useOnboardingStatus(needsForm)
  const countries = useCountries(needsForm)

  function open(): boolean {
    if (state === 'failed') setMode(verificationFailure(kyb?.failure_reason).mode)
    else if (state === 'not-started') setMode('start')
    if (needsForm) setFormOpen(true)
    if (state === 'pending') {
      setNote('in-progress')
      setNoteOpen(true)
    }
    return needsForm || state === 'pending'
  }

  const company = kyb !== undefined && kyb.kind !== 'individual'
  useEffect(() => {
    if (!company || !userId) return
    if (state !== 'verified') {
      writeWaiting(userId)
      return
    }
    if (readWaiting() !== userId) return
    writeWaiting(null)
    const show = window.setTimeout(() => setVerified(true))
    return () => window.clearTimeout(show)
  }, [company, state, userId])

  useEffect(() => {
    if (!verified) return
    const timer = window.setTimeout(() => setVerified(false), VERIFIED_BANNER_MS)
    return () => window.clearTimeout(timer)
  }, [verified])

  return (
    <VerificationContext value={open}>
      {children}
      <ReverificationDialog
        // Each way in starts from its own fields.
        key={mode}
        open={formOpen}
        mode={mode}
        signup={signupDetails(status.data, countries.data)}
        onClose={() => setFormOpen(false)}
        onDone={(answer) => {
          setFormOpen(false)
          // Verified at once shows its banner instead, and inactive its block.
          if (answer.status !== 'pending') return
          setNote(mode === 'start' ? 'first-submitted' : 'submitted')
          setNoteOpen(true)
        }}
        onStale={() => {
          setFormOpen(false)
          void queryClient.invalidateQueries({ queryKey: queryKeys.kyb })
        }}
      />
      <VerificationDialog open={noteOpen} note={note} onClose={() => setNoteOpen(false)} />
      <CompanyInactiveDialogs
        open={state === 'inactive'}
        // The API has no way to take a support message yet, so it isn't "sent".
        onMessaged={() => onSignOut('support-drafted')}
        onIdle={() => onSignOut()}
      />
      <Toaster
        toast={
          verified
            ? {
                key: 'company-verified',
                position: 'page-top',
                content: (
                  <BannerSmall state="success" onClose={() => setVerified(false)}>
                    Company Account verified
                  </BannerSmall>
                ),
              }
            : null
        }
        onDismiss={() => setVerified(false)}
      />
    </VerificationContext>
  )
}

export { useOpenVerification, VerificationProvider }
