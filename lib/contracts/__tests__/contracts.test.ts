import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  companySigner,
  contractBody,
  contractParts,
  currentContract,
  fromContractDocument,
  payText,
  toContract,
  toContractDocument,
} from '@/lib/contracts/contract'
import { contractBanner } from '@/lib/contracts/contract-banner'
import { fieldsLeft, fieldsToFill, newField, PAGE_WIDTH } from '@/lib/contracts/fields'
import { pictureProblem } from '@/lib/contracts/signature-image'
import { documentFrom, templateBody, toContractTemplate } from '@/lib/contracts/templates'
import { useContractEdits } from '@/lib/contracts/use-contract-edits'
import { withdrawnToast } from '@/lib/contracts/withdraw'

import type { ApiContract } from '@/lib/contracts/contract'

const NOW = Date.parse('2026-12-31T12:00:00Z')
const signer = (status: string, at = '') => ({
  id: status + at,
  name: 'Bob',
  status,
  signed_at: at,
})
const make = (row: ApiContract) =>
  toContract({ id: 'o1', document: { source: 'template', body: '# Hi' }, ...row })
const banner = (row: ApiContract, draftReopened = false) =>
  contractBanner(make(row), 'Sofia', { now: NOW, draftReopened })

describe('the line across the top of a contract', () => {
  it.each<[string, ApiContract, string, string[]]>([
    ['a draft', {}, 'This contract hasn’t been sent yet.', []],
    [
      'waiting for the team',
      { signers: [signer('signed', '2026-12-30'), signer('waiting')] },
      'Awaiting team signatures · 1 of 2 signed',
      ['Send reminder'],
    ],
    [
      'signed by the team',
      { signers: [signer('signed', '2026-12-30')] },
      'All team members have signed, send contract to candidate',
      [],
    ],
    [
      'sent',
      { status: 'sent', sent_at: '2026-12-30T12:00:00Z' },
      'Sent to Sofia on 30 December 2026 · Waiting for their signature',
      [],
    ],
    [
      'opened',
      { status: 'viewed', viewed_at: '2026-12-31T10:00:00Z' },
      'Sofia opened the contract · 2h ago',
      [],
    ],
    [
      'edited after sending',
      { status: 'viewed', edited: true },
      'You’ve edited this document since sending',
      ['Undo changes', 'Resend'],
    ],
    [
      'not delivered',
      { status: 'failed', sent_to: 'sofia@example.com' },
      'Couldn’t deliver to sofia@example.com',
      ['Check and resend email'],
    ],
    [
      'declined',
      { status: 'declined', declined_at: '2026-12-30T12:00:00Z' },
      'Sofia declined the offer · 30 Dec',
      [],
    ],
    [
      'withdrawn',
      { status: 'withdrawn', withdrawn_at: '2026-12-30T12:00:00Z' },
      'You withdrew this offer on 30 December 2026',
      [],
    ],
    [
      'expired',
      { status: 'expired', expires_at: '2026-12-30T12:00:00Z' },
      'Offer expired on 30 Dec',
      ['Resend'],
    ],
    [
      'signed by the candidate only',
      { status: 'signed', signed_at: '2026-12-30T12:00:00Z', signers: [signer('waiting')] },
      'Sofia has signed the contract',
      ['Start onboarding'],
    ],
    [
      'signed by everyone, on the day of the last one',
      {
        status: 'signed',
        signed_at: '2026-12-29T12:00:00Z',
        signers: [signer('signed', '2026-12-30T12:00:00Z')],
      },
      'Signed by all parties · 30 Dec',
      ['Download'],
    ],
  ])('%s', (_, row, text, actions) => {
    const line = banner(row)!
    expect(line.text).toBe(text)
    expect(line.actions.map((action) => action.label)).toEqual(actions)
    if (line.icon)
      expect(existsSync(join('public/dashboard/icons', `${line.icon}.svg`)), line.icon).toBe(true)
  })

  it('has its own words for a draft from before, and none before it is set up', () => {
    expect(banner({}, true)?.text).toBe('This contract has not yet been sent.')
    expect(banner({ document: null })).toBeNull()
  })
})

describe('a contract from the server', () => {
  it('reads an offer from before contracts as a document of its words', () => {
    const { document } = toContract({ body: 'Dear Test' })
    expect(document).toMatchObject({ source: 'template', body: 'Dear Test', fields: [] })
    expect(toContract({ body: '', document: null }).document).toBeNull()
  })

  it('goes back as it came', () => {
    const document = toContractDocument({
      source: 'upload',
      file: {
        id: 'f',
        filename: 'a.pdf',
        content_type: 'application/pdf',
        size_bytes: 3,
        url: '/f',
      },
      fields: [newField('candidate', 'date', { part: 0, x: 1, y: 2 }, 'd')],
    })!
    expect(toContractDocument(fromContractDocument(document))).toEqual(document)
  })

  it('makes a new contract from a template saved from a file', () => {
    const file = { id: 'f', filename: 'a.pdf', url: '/f' }
    const fields = [newField('company', 'signature', { part: 0, x: 1, y: 2 }, 's')]
    const uploaded = toContractDocument({ source: 'upload', file, fields })!
    expect(templateBody(uploaded, 'Mine', 'me')).toEqual({
      name: 'Mine',
      body: '',
      visibility: 'me',
      file_id: 'f',
      fields,
    })
    const made = documentFrom(toContractTemplate({ id: 't', name: 'Mine', file, fields }), {})
    expect(made).toEqual({ ...uploaded, templateId: 't' })
  })

  it('sends words alone for a template of words, which is all the API takes', () => {
    const words = toContractDocument({ source: 'template', body: '# Hi', fields: [] })!
    expect(templateBody(words, 'Mine', 'me')).toEqual({
      name: 'Mine',
      body: '# Hi',
      visibility: 'me',
    })
  })

  it('keeps headings and paragraphs through an edit', () => {
    const body = '# Title\n\nFirst\nline\n\n## Pay\n\nLast'
    expect(contractParts(body).map((part) => part.kind)).toEqual([
      'title',
      'text',
      'heading',
      'text',
    ])
    expect(contractBody(contractParts(body))).toBe(body)
  })

  it('takes the live offer over an older one that is finished', () => {
    const old = make({ id: 'old', status: 'withdrawn' })
    const live = make({ id: 'live', status: 'sent' })
    expect(currentContract([old, live])?.id).toBe('live')
    expect(currentContract([old])?.id).toBe('old')
    expect(currentContract([])).toBeNull()
  })

  it('shows one person’s signature, name and date for the company: the first to sign', () => {
    const waiting = signer('waiting')
    const [late, early] = [signer('signed', '2026-12-31'), signer('signed', '2026-12-30')]
    expect(companySigner(make({ signers: [waiting, late, early] }))?.id).toBe(early.id)
    expect(companySigner(make({ signers: [waiting] }))?.id).toBe(waiting.id)
    expect(companySigner(make({}))).toBeUndefined()
  })

  it('says the pay in one line', () => {
    const { details } = make({
      details: { amount: '39,000', currency: 'GBP', pay_type: 'annually' },
    })
    expect(payText(details)).toBe('GBP 39,000 a year')
    expect(payText({ ...details, amount: '' })).toBe('')
  })
})

describe('the fields', () => {
  const at = (part: number, x: number, y: number) => ({ part, x, y })
  const fields = [
    newField('candidate', 'date', at(2, 0, 0), 'last'),
    newField('candidate', 'signature', at(1, 0, 0), 'first'),
    newField('candidate', 'full_name', at(0, 0, 0), 'auto'),
    newField('company', 'signature', at(0, 0, 0), 'company'),
  ]

  it('stay on the page', () => {
    expect(newField('candidate', 'signature', at(0, 9999, 0), 'a').x).toBe(PAGE_WIDTH - 104)
    expect(newField('candidate', 'signature', at(0, -5, 0), 'a').x).toBe(0)
  })

  it('are filled in reading order, without the other party’s or the automatic ones', () => {
    expect(fieldsToFill(fields, 'candidate').map((field) => field.id)).toEqual(['first', 'last'])
    expect(
      fieldsLeft(fields, 'candidate', { first: 'data:', last: ' ' }).map((field) => field.id),
    ).toEqual(['last'])
  })
})

describe('undo and redo', () => {
  it('takes typing in one place as one step, and drops redo after a new change', () => {
    const { result } = renderHook(() => useContractEdits({ name: '', document: null }))
    expect(result.current.undo).toBeUndefined()
    act(() => result.current.edit({ name: 'A' }, 'name'))
    act(() => result.current.edit({ name: 'AB' }, 'name'))
    act(() => result.current.edit({ name: 'C' }))
    act(() => result.current.undo?.())
    expect(result.current.edits.name).toBe('AB')
    act(() => result.current.undo?.())
    expect(result.current.edits.name).toBe('')
    act(() => result.current.redo?.())
    expect(result.current.edits.name).toBe('AB')
    act(() => result.current.edit({ name: 'D' }))
    expect(result.current.redo).toBeUndefined()
  })
})

it('says which part of a withdrawal didn’t go through', () => {
  expect(withdrawnToast('')).toEqual({ kind: 'done', message: 'Contract withdrawn' })
  expect(withdrawnToast('the email wasn’t sent')).toEqual({
    kind: 'error',
    message: 'Contract withdrawn, but the email wasn’t sent',
  })
})

it('takes a picture of a signature up to 2 MB, as the server does', () => {
  const picture = (bytes: number, type = 'image/png'): File =>
    new File([new Uint8Array(bytes)], 'signature', { type })
  expect(pictureProblem(picture(2 * 1024 * 1024))).toBeNull()
  expect(pictureProblem(picture(2 * 1024 * 1024 + 1))).toBe('It has to be under 2 MB')
  expect(pictureProblem(picture(10, 'image/gif'))).toBe('Choose a JPEG or PNG image')
})
