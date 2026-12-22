import { describe, expect, it } from 'vitest'

import {
  EMPTY_NOTE,
  NO_DRAFTS,
  hasUnsaved,
  keptMentions,
  mentionName,
  mentionParts,
  mentionQuery,
  noteBody,
  noteTime,
} from '../note-text'

const alice = { userId: 'u1', name: 'Alice' }
const aliceMorgan = { userId: 'u2', name: 'Alice Morgan' }

describe('mentions in a note', () => {
  it('cuts the text at each one, and nothing is lost', () => {
    const text = 'Hi @Alice, ask @Alice Morgan.'
    const parts = mentionParts(text, [alice, aliceMorgan])
    expect(parts.map((part) => part.text).join('')).toBe(text)
    expect(parts.filter((part) => part.mention).map((part) => part.mention?.userId)).toEqual([
      'u1',
      'u2',
    ])
  })

  it('leaves longer words and email addresses alone', () => {
    expect(keptMentions('@Aliceson and bob@Alice', [alice])).toEqual([])
    expect(keptMentions('@Alice @Alice', [alice])).toEqual([alice])
  })

  it('finds what is typed after an @ before the caret', () => {
    expect(mentionQuery('Hi @al', 6)).toEqual({ from: 3, query: 'al' })
    expect(mentionQuery('Hi @al', 2)).toBeNull()
    expect(mentionQuery('me@al', 5)).toBeNull()
    expect(mentionQuery('Hi @al x', 8)).toBeNull()
  })

  it('writes the first name, or all of it when two people share one', () => {
    expect(mentionName('Alice Morgan', ['Alice Morgan', 'Bob Okafor'])).toBe('Alice')
    expect(mentionName('Alice Morgan', ['Alice Morgan', 'Alice Chen'])).toBe('Alice Morgan')
  })

  it('sends only the mentions still in the text', () => {
    const body = noteBody(
      { ...EMPTY_NOTE, body: ' Hi @Alice ', mentions: [alice, aliceMorgan] },
      true,
    )
    expect(body).toMatchObject({ body: 'Hi @Alice', mentions: [alice], attachmentIds: [] })
  })
})

describe('leaving with a note unposted', () => {
  it('asks only when something would be lost', () => {
    const was = { ...EMPTY_NOTE, body: 'Good' }
    expect(hasUnsaved(NO_DRAFTS)).toBe(false)
    expect(hasUnsaved({ fresh: { ...EMPTY_NOTE, body: '  ' }, edit: null })).toBe(false)
    expect(hasUnsaved({ fresh: { ...EMPTY_NOTE, body: 'x' }, edit: null })).toBe(true)
    expect(hasUnsaved({ fresh: null, edit: { ...was, noteId: 'n', was } })).toBe(false)
    expect(hasUnsaved({ fresh: null, edit: { ...was, visibility: 'me', noteId: 'n', was } })).toBe(
      true,
    )
  })
})

describe("a note's age", () => {
  const now = new Date('2026-12-22T12:00:00')
  it.each([
    ['2026-12-22T11:59:30', 'Less than 1 minute ago'],
    ['2026-12-22T11:59:00', '1 minute ago'],
    ['2026-12-22T09:00:00', '3 hours ago'],
    ['2026-12-09T09:00:00', '9 Dec. 2026'],
    ['2026-05-09T09:00:00', '9 May 2026'],
    ['', ''],
  ])('%s reads %s', (at, text) => expect(noteTime(at, now)).toBe(text))
})
