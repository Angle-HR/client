'use client'

import { useQueryClient } from '@tanstack/react-query'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { queryKeys } from '@/lib/query-keys'
import { isSignedInPath, releaseHold, sessionLeft } from '@/lib/session'
import { useSessionStatus } from '@/lib/use-session-status'

/**
 * Sends the person to sign-in when their session ends, then empties the query
 * cache, so the next person to sign in here starts from nothing.
 *
 * The cache is emptied only once the signed-in page is gone: a page still on
 * screen would ask for everything again, get another 401, and go round.
 */
function SessionWatcher(): null {
  const router = useRouter()
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const status = useSessionStatus()

  useEffect(() => {
    if (status !== 'left') return
    if (isSignedInPath(pathname)) {
      router.replace('/login')
      return
    }
    queryClient.clear()
    sessionLeft()
  }, [status, pathname, router, queryClient])

  // Another page: whatever was being saved on the last one is behind them.
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    releaseHold(pathname)
  }, [pathname])

  // Back from signing in in another tab: asking for the account ends the hold.
  useEffect(() => {
    if (status !== 'held') return
    const check = () => {
      if (document.visibilityState === 'visible') {
        void queryClient.refetchQueries({ queryKey: queryKeys.me })
      }
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [status, queryClient])

  return null
}

export { SessionWatcher }
