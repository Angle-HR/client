import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { BreakUi } from '@/docs/break-ui/break-ui'

export const metadata = { title: 'Break UI (dev only)' }

// Dev-only worst-case page (break-ui skill). Never served in production.
export default function BreakUiPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <Suspense>
      <BreakUi />
    </Suspense>
  )
}
