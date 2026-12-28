'use client'

import { useState } from 'react'

import { BannerSmall, Toaster } from '@/components/ui'

import type { SignOutNotice } from '@/lib/session'

/**
 * Says on sign-in what became of the support message from the inactive-company
 * block (6132:42136). It stays until it's closed: it is the only answer they get.
 *
 * `support-sent` has Figma's words, and waits for the API to take support
 * messages. Until then the message only opens in the person's email app, so
 * `support-drafted` says that instead. Not in Figma.
 */
function SignOutBanner({ notice }: { notice: SignOutNotice | null }) {
  const [open, setOpen] = useState(true)
  return (
    <Toaster
      toast={
        notice && open
          ? {
              key: notice,
              position: 'page-top',
              content: (
                <BannerSmall
                  state={notice === 'support-sent' ? 'success' : 'info'}
                  onClose={() => setOpen(false)}
                >
                  {notice === 'support-sent'
                    ? 'Message sent. Support will follow up shortly.'
                    : 'Send the message from your email app.'}
                </BannerSmall>
              ),
            }
          : null
      }
      onDismiss={() => setOpen(false)}
    />
  )
}

export { SignOutBanner }
