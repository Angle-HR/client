'use client'

import { useCallback, useState } from 'react'

import type { ContractDocument } from './contract'

/** What the editor changes by hand, and Undo and Redo go through. */
interface ContractEdits {
  name: string
  document: ContractDocument | null
}

interface History {
  past: ContractEdits[]
  now: ContractEdits
  future: ContractEdits[]
  /** Typing in one place in a row is one step. */
  step: { key: string; at: number } | null
}

const SAME_STEP_MS = 1000
const MAX_STEPS = 100

function changed(
  history: History,
  next: Partial<ContractEdits>,
  key: string | undefined,
  at: number,
): History {
  const { past, now, step } = history
  const joins = key !== undefined && step?.key === key && at - step.at < SAME_STEP_MS
  return {
    past: joins ? past : [...past, now].slice(-MAX_STEPS),
    now: { ...now, ...next },
    future: [],
    step: key === undefined ? null : { key, at },
  }
}

/** The contract's name and document as they are being edited, with Undo and Redo. */
function useContractEdits(start: ContractEdits) {
  const [history, setHistory] = useState<History>({
    past: [],
    now: start,
    future: [],
    step: null,
  })

  /** `key` names what is being typed in, so the typing is one step. */
  const edit = useCallback((next: Partial<ContractEdits>, key?: string): void => {
    const at = Date.now()
    setHistory((current) => changed(current, next, key, at))
  }, [])

  const undo = useCallback((): void => {
    setHistory((current) => {
      const before = current.past.at(-1)
      if (!before) return current
      return {
        past: current.past.slice(0, -1),
        now: before,
        future: [current.now, ...current.future],
        step: null,
      }
    })
  }, [])

  const redo = useCallback((): void => {
    setHistory((current) => {
      const [after, ...future] = current.future
      if (!after) return current
      return { past: [...current.past, current.now], now: after, future, step: null }
    })
  }, [])

  /** Takes the server's version, such as after Undo changes. */
  const reset = useCallback((now: ContractEdits): void => {
    setHistory({ past: [], now, future: [], step: null })
  }, [])

  return {
    edits: history.now,
    edit,
    undo: history.past.length > 0 ? undo : undefined,
    redo: history.future.length > 0 ? redo : undefined,
    reset,
  }
}

export { useContractEdits }
export type { ContractEdits }
