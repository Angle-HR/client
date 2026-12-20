'use client'

import { useCallback, useSyncExternalStore } from 'react'

/**
 * Starred candidates, kept in this browser for the person signed in. The API
 * has Follow but no star yet, so stars aren't shared with the team or other
 * devices; move them to the server once it has one. Stored per user as a list
 * of application ids.
 */
const PREFIX = 'openhr.starred.'
const EMPTY: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()
// The parsed set for each stored string, so a snapshot keeps its identity
// until the stored value changes (useSyncExternalStore needs that).
const cache = new Map<string, { raw: string | null; ids: ReadonlySet<string> }>()

function starKey(userId: string): string {
  return PREFIX + userId
}

function readStars(key: string): ReadonlySet<string> {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(key)
  } catch {
    return EMPTY
  }
  const hit = cache.get(key)
  if (hit && hit.raw === raw) return hit.ids
  let ids = EMPTY
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (Array.isArray(parsed))
      ids = new Set(parsed.filter((id): id is string => typeof id === 'string'))
  } catch {
    ids = EMPTY
  }
  cache.set(key, { raw, ids })
  return ids
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange)
  // Another tab starring someone.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(PREFIX)) onChange()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onStorage)
  }
}

interface Starred {
  /** The starred application ids. */
  ids: ReadonlySet<string>
  /** False until the signed-in person is known: there's nowhere to keep a star yet. */
  ready: boolean
  setStarred: (appId: string, starred: boolean) => void
}

function useStarred(userId: string | undefined): Starred {
  const key = userId ? starKey(userId) : null
  const ids = useSyncExternalStore(
    subscribe,
    () => (key ? readStars(key) : EMPTY),
    () => EMPTY,
  )
  const setStarred = useCallback(
    (appId: string, starred: boolean) => {
      if (!key) return
      const next = new Set(readStars(key))
      if (starred) next.add(appId)
      else next.delete(appId)
      try {
        if (next.size) window.localStorage.setItem(key, JSON.stringify([...next]))
        else window.localStorage.removeItem(key)
      } catch {
        return
      }
      for (const listener of listeners) listener()
    },
    [key],
  )
  return { ids, ready: key !== null, setStarred }
}

export { starKey, useStarred }
export type { Starred }
