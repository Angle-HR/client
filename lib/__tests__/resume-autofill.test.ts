import { describe, expect, it } from 'vitest'

import { autofillAnswers, readResume } from '@/lib/careers/resume-autofill'
import { docxText } from '@/lib/careers/resume-text'
import { defaultApplicationForm } from '@/lib/jobs/application-form'

const CV = `JANE OKAFOR
Senior Product Designer
London, UK | jane.okafor@example.com | +44 7700 900203
linkedin.com/in/jane-okafor | github.com/janeok
EXPERIENCE
Acme 2019 - 2023`

describe('readResume', () => {
  it('finds the contact details in a CV header', () => {
    expect(readResume(CV)).toEqual({
      name: 'Jane Okafor',
      email: 'jane.okafor@example.com',
      phone: '+44 7700 900203',
      location: 'London, UK',
      linkedin: 'linkedin.com/in/jane-okafor',
      website: 'github.com/janeok',
    })
  })

  it('does not take a year range for a phone number', () => {
    expect(readResume('Sam Lee\nAcme 2019 - 2023').phone).toBeUndefined()
  })
})

describe('autofillAnswers', () => {
  const { questions } = defaultApplicationForm()
  const file = new File(['x'], 'cv.pdf', { type: 'application/pdf' })

  it('fills the questions that ask for each detail, and attaches the CV', () => {
    const found = autofillAnswers(questions, readResume(CV), file, {})
    expect(found).toMatchObject({
      'full-name': 'Jane Okafor',
      'email-address': 'jane.okafor@example.com',
      location: 'London, UK',
      socials: 'linkedin.com/in/jane-okafor',
      portfolio: 'github.com/janeok',
      'cv-resume': [file],
    })
  })

  it('never replaces an answer the candidate typed', () => {
    const found = autofillAnswers(questions, readResume(CV), file, { 'full-name': 'Jane O.' })
    expect(found).not.toHaveProperty('full-name')
  })
})

/** A zip with one stored (uncompressed) file, as the format lays it out. */
function storedZip(name: string, content: string): ArrayBuffer {
  const enc = new TextEncoder()
  const fileName = enc.encode(name)
  const body = enc.encode(content)
  const local = new Uint8Array(30 + fileName.length + body.length)
  const lv = new DataView(local.buffer)
  lv.setUint32(0, 0x04034b50, true)
  lv.setUint32(18, body.length, true)
  lv.setUint32(22, body.length, true)
  lv.setUint16(26, fileName.length, true)
  local.set(fileName, 30)
  local.set(body, 30 + fileName.length)
  const central = new Uint8Array(46 + fileName.length)
  const cv = new DataView(central.buffer)
  cv.setUint32(0, 0x02014b50, true)
  cv.setUint32(20, body.length, true)
  cv.setUint32(24, body.length, true)
  cv.setUint16(28, fileName.length, true)
  cv.setUint32(42, 0, true)
  central.set(fileName, 46)
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, 1, true)
  ev.setUint16(10, 1, true)
  ev.setUint32(12, central.length, true)
  ev.setUint32(16, local.length, true)
  const all = new Uint8Array(local.length + central.length + end.length)
  all.set(local, 0)
  all.set(central, local.length)
  all.set(end, local.length + central.length)
  return all.buffer
}

describe('docxText', () => {
  it('reads the paragraphs of word/document.xml', async () => {
    const xml =
      '<w:document><w:body><w:p><w:r><w:t>Jane Okafor</w:t></w:r></w:p><w:p><w:r><w:t>jane@example.com &amp; more</w:t></w:r></w:p></w:body></w:document>'
    const text = await docxText(storedZip('word/document.xml', xml))
    expect(text.split('\n').filter(Boolean)).toEqual(['Jane Okafor', 'jane@example.com & more'])
  })
})
