'use client'

import { useRef, useState } from 'react'

import { BannerLarge, BannerSmall, Toaster } from '@/components/ui/banner'
import { Button } from '@/components/ui/button'

import type { ToastEntry } from '@/components/ui/banner'

// Banners as toasts, with Sonner's motion: Banner small at the top centre,
// Banner large at the bottom right. Show one, then another before the first
// has gone, or swipe one toward its edge.
export default function BannerToast() {
  const [toast, setToast] = useState<ToastEntry | null>(null)
  const id = useRef(0)
  const dismiss = () => setToast(null)

  function show(kind: 'small' | 'large' | 'loading') {
    id.current += 1
    const key = id.current
    if (kind === 'small') {
      setToast({
        key,
        position: 'top-center',
        content: (
          <BannerSmall state="info" showCloseButton={false} withButton onUndo={dismiss}>
            Job reopened
          </BannerSmall>
        ),
      })
      return
    }
    if (kind === 'large') {
      setToast({
        key,
        position: 'bottom-right',
        content: <BannerLarge state="success" title="Templates deleted" onClose={dismiss} />,
      })
      return
    }
    // A loading toast that turns into its outcome in place: the same key.
    setToast({
      key,
      position: 'bottom-right',
      content: <BannerLarge state="loading" title="Exporting selection" onClose={dismiss} />,
    })
    window.setTimeout(() => {
      setToast((current) =>
        current?.key === key
          ? {
              key,
              position: 'bottom-right',
              content: <BannerLarge state="success" title="Selection exported" onClose={dismiss} />,
            }
          : current,
      )
    }, 1500)
  }

  return (
    <div className="relative h-[280px] w-[37rem] max-w-full overflow-hidden">
      <div className="flex h-full flex-wrap content-center items-center justify-center gap-[8px]">
        <Button variant="secondary" size="sm" onClick={() => show('small')}>
          Banner small
        </Button>
        <Button variant="secondary" size="sm" onClick={() => show('large')}>
          Banner large
        </Button>
        <Button variant="secondary" size="sm" onClick={() => show('loading')}>
          Loading, then done
        </Button>
      </div>
      <Toaster toast={toast} onDismiss={dismiss} />
    </div>
  )
}
