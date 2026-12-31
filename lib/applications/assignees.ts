'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'

import { useSetAssignees } from '@/lib/mutations'
import { queryKeys } from '@/lib/query-keys'

import type { ApplicantDetail } from './api'

/**
 * Who's assigned to an application. The server keeps them for the team. An
 * older one sends no list, so there they stay in this browser, stored per
 * application as a list of people's ids in the order they were added.
 */
const PREFIX = 'openhr.assigned.'
const NONE: readonly string[] = []
const listeners = new Set<() => void>()
// The parsed list for each stored string, so a snapshot keeps its identity
// until the stored value changes (useSyncExternalStore needs that).
const cache = new Map<string, { raw: string | null; ids: readonly string[] }>()

function assigneesKey(appId: string): string {
  return PREFIX + appId
}

function readAssignees(key: string): readonly string[] {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(key)
  } catch {
    return NONE
  }
  const hit = cache.get(key)
  if (hit && hit.raw === raw) return hit.ids
  let ids = NONE
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (Array.isArray(parsed))
      ids = [...new Set(parsed.filter((id): id is string => typeof id === 'string'))]
  } catch {
    ids = NONE
  }
  cache.set(key, { raw, ids })
  return ids
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange)
  // Another tab assigning someone.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(PREFIX)) onChange()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onStorage)
  }
}

interface Assignees {
  /** The assigned people's ids, oldest first. */
  ids: readonly string[]
  /** Adds or removes one person, on top of whoever is assigned now. */
  setAssigned: (userId: string, assigned: boolean) => void
}

/** `saved` is the server's list, if it keeps one; `onError` hears of a change it refused. */
function useAssignees(
  jobId: string,
  appId: string,
  saved: readonly string[] | undefined,
  onError?: (cause: unknown) => void,
): Assignees {
  const inBrowser = useBrowserAssignees(appId)
  const queryClient = useQueryClient()
  const { mutate } = useSetAssignees(jobId)
  const setAssigned = useCallback(
    (userId: string, assigned: boolean) => {
      // As they are now: Undo changes several, one after another.
      const record = queryClient.getQueryData<ApplicantDetail>(queryKeys.application(jobId, appId))
      const others = (record?.assigneeIds ?? []).filter((id) => id !== userId)
      mutate({ appId, userIds: assigned ? [...others, userId] : others }, { onError })
    },
    [queryClient, mutate, jobId, appId, onError],
  )
  return saved ? { ids: saved, setAssigned } : inBrowser
}

function useBrowserAssignees(appId: string): Assignees {
  const key = assigneesKey(appId)
  const ids = useSyncExternalStore(
    subscribe,
    () => readAssignees(key),
    () => NONE,
  )
  const setAssigned = useCallback(
    (userId: string, assigned: boolean) => {
      const others = readAssignees(key).filter((id) => id !== userId)
      const next = assigned ? [...others, userId] : others
      try {
        if (next.length) window.localStorage.setItem(key, JSON.stringify(next))
        else window.localStorage.removeItem(key)
      } catch {
        return
      }
      for (const listener of listeners) listener()
    },
    [key],
  )
  return { ids, setAssigned }
}

export { assigneesKey, useAssignees }
export type { Assignees }
