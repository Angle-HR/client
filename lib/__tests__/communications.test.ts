// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  attachmentFormat,
  deliveryError,
  emailThreads,
  fillPlaceholders,
  formatFileSize,
  isLiveOffer,
  messageState,
  replySubject,
  threadSubject,
  toAttachment,
  toMessage,
  toOffer,
} from '../applications/communications'

describe('messageState', () => {
  it('says where a message stands', () => {
    expect(messageState(toMessage({ status: 'sent' })).tone).toBe('ok')
    expect(messageState(toMessage({ status: 'scheduled' })).label).toBe('Scheduled')
    expect(messageState(toMessage({ status: 'failed' })).tone).toBe('bad')
    expect(messageState(toMessage({ status: 'cancelled' })).tone).toBe('off')
  })
})

describe('isLiveOffer', () => {
  it('is true for a draft, a sent or an opened offer only', () => {
    for (const status of ['draft', 'sent', 'viewed']) {
      expect(isLiveOffer(toOffer({ status }))).toBe(true)
    }
    for (const status of ['signed', 'declined', 'expired', 'withdrawn']) {
      expect(isLiveOffer(toOffer({ status }))).toBe(false)
    }
  })
})

describe('fillPlaceholders', () => {
  it('fills the known words and leaves unknown ones as typed', () => {
    expect(
      fillPlaceholders('Hi {{candidate_name}}, {{ company }} {{nope}}', {
        candidate_name: 'Ada',
        company: 'Acme',
      }),
    ).toBe('Hi Ada, Acme {{nope}}')
  })
})

describe('formatFileSize', () => {
  it('uses the largest unit that fits', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(2048)).toBe('2 KB')
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB')
  })
})

describe('delivery errors (Figma 10670:731722)', () => {
  it('shows the reason as the label, as Figma does', () => {
    const failed = (error: string) => messageState(toMessage({ status: 'failed', error })).label
    expect(failed('550 5.1.1 The email account that you tried to reach does not exist')).toBe(
      'Invalid email address',
    )
    expect(failed('Domain gmial.com not found (no MX record)')).toBe('Email domain not found')
    expect(failed('Message rejected as spam')).toBe('Blocked by recipient')
    expect(failed('Mailbox disabled')).toBe('Inbox no longer active')
    expect(failed('Timed out')).toBe('Could not be sent')
    expect(deliveryError(undefined)).toBeUndefined()
  })
})

describe('email threads', () => {
  const email = (id: string, subject: string, at: string) =>
    toMessage({ id, subject, status: 'sent', sent_at: at, created_at: at })

  it('answers with one "Re:", however deep the thread', () => {
    expect(replySubject('Follow up')).toBe('Re: Follow up')
    expect(replySubject('Re: Re: Follow up')).toBe('Re: Follow up')
    expect(threadSubject('RE: fwd: Follow up')).toBe('Follow up')
  })

  it('groups by subject, oldest first inside, newest thread first', () => {
    const threads = emailThreads([
      email('m1', 'Follow up', '2026-12-01T09:00:00Z'),
      email('m2', 'Case study', '2026-12-02T09:00:00Z'),
      email('m3', 'Re: Follow up', '2026-12-03T09:00:00Z'),
    ])
    expect(threads.map((thread) => thread.subject)).toEqual(['Follow up', 'Case study'])
    expect(threads[0]?.messages.map((message) => message.id)).toEqual(['m1', 'm3'])
  })

  it("draws a file with its own format's picture", () => {
    const file = (filename: string, content_type = '') => toAttachment({ filename, content_type })
    expect(attachmentFormat(file('cv.pdf', 'application/pdf'))).toBe('pdf')
    expect(attachmentFormat(file('photo.PNG'))).toBe('image')
    expect(attachmentFormat(file('notes.docx'))).toBe('word')
  })
})
