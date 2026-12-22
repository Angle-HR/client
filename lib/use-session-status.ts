'use client'

import { useSyncExternalStore } from 'react'

import { onSessionChange, sessionStatus } from './session'

import type { SessionStatus } from './session'

function useSessionStatus(): SessionStatus {
  return useSyncExternalStore(onSessionChange, sessionStatus, () => 'live')
}

export { useSessionStatus }
