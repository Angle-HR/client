import { useCallback, useRef } from 'react'

import type { KeyboardEvent } from 'react'

/** Letters typed closer together than this are one word: "m", "u" finds "Multiple choice". */
const TYPE_AHEAD_MS = 1000

/** Lower case with accents dropped, so "e" finds "Élodie". */
function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').trimStart().toLowerCase()
}

/** A row's name: its main text, not its avatar's initials or its sub-text. */
function rowText(row: HTMLElement): string {
  return plain((row.querySelector('[data-truncates]') ?? row).textContent ?? '')
}

/**
 * The row that typing `typed` goes to, or null when no row starts with it. One
 * letter, or the same one again, goes to the next row that starts with it, and
 * round to the first; more letters stay on the current row while it matches.
 */
function findByTyping(
  rows: HTMLElement[],
  typed: string,
  current: HTMLElement | null,
): HTMLElement | null {
  const letters = Array.from(plain(typed))
  if (letters.length === 0) return null
  const cycling = letters.every((letter) => letter === letters[0])
  const word = cycling ? letters[0]! : letters.join('')
  const from = (current ? rows.indexOf(current) : -1) + (cycling ? 1 : 0)
  const start = Math.max(from, 0)
  const ordered = [...rows.slice(start), ...rows.slice(0, start)]
  return (
    ordered.find((row) => {
      const text = rowText(row)
      // "2" finds the time "02:30 PM" as well as "02" does.
      return text.startsWith(word) || (/^0\d/.test(text) && text.slice(1).startsWith(word))
    }) ?? null
  )
}

/**
 * Jumps through an open list by typing, as the system's own menus do. Not in
 * Figma (asked for on 23 Dec 2026). For lists without a search field.
 *
 * The function it returns is called on each key press. It gives null when the
 * key isn't typing (an arrow, a shortcut, Space on its own), so the list
 * handles it; otherwise it marks the key as handled, so a shortcut on the page
 * behind doesn't run too, and gives the row to go to, if there is one.
 */
function useTypeAhead(): (
  event: KeyboardEvent,
  rows: HTMLElement[],
  current: HTMLElement | null,
) => { row: HTMLElement | null } | null {
  const last = useRef({ text: '', at: 0 })
  return useCallback((event, rows, current) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return null
    if (Array.from(event.key).length !== 1) return null
    const now = Date.now()
    const before = now - last.current.at < TYPE_AHEAD_MS ? last.current.text : ''
    const text = before + event.key
    const row = findByTyping(rows, text, current)
    // Space picks, unless it carries on a name being typed ("short t").
    if (event.key === ' ' && (!before || !row)) return null
    event.preventDefault()
    last.current = { text, at: now }
    return { row }
  }, [])
}

export { TYPE_AHEAD_MS, findByTyping, useTypeAhead }
