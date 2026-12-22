import { describe, expect, it } from 'vitest'

import {
  cleanSignature,
  copyName,
  isBlankSignature,
  linkAddresses,
  linkFor,
  signatureOf,
  type Signature,
} from '@/lib/applications/signatures'

const PNG = 'data:image/png;base64,iVBORw0KGgo='

describe('cleanSignature', () => {
  it('keeps what the editor can make', () => {
    expect(cleanSignature('<p><strong>Jo</strong> <em>x</em> <u>y</u></p><div>z<br></div>')).toBe(
      '<p><b>Jo</b> <i>x</i> <u>y</u></p><p>z<br></p>',
    )
    expect(cleanSignature(`<p><img src="${PNG}" alt="Logo" onerror="x()"></p>`)).toBe(
      `<p><img src="${PNG}" alt="Logo" height="44"></p>`,
    )
  })

  it.each([
    '<script>x()</script>',
    '<style>*{}</style>',
    '<iframe src="https://a.b"></iframe>',
    '<svg onload="x()"><text>a</text></svg>',
    '<img src="javascript:x()">',
    '<img src="data:image/svg+xml;base64,AAAA">',
  ])('drops %s', (html) => expect(cleanSignature(html)).toBe(''))

  it('drops handlers, styles and unsafe links but keeps the words', () => {
    expect(
      cleanSignature('<p style="color:red" onclick="x()"><a href=" javascript:x()">Hi</a></p>'),
    ).toBe('<p>Hi</p>')
    expect(cleanSignature('<a href="https://a.b/?q=&quot;x">A &amp; B</a>')).toBe(
      '<a href="https://a.b/?q=&quot;x" target="_blank" rel="noopener noreferrer">A &amp; B</a>',
    )
  })

  it('changes nothing the second time', () => {
    const once = cleanSignature(`<div>a&nbsp;b &lt;c&gt;<a href="mailto:a@b.co">m</a></div>`)
    expect(cleanSignature(once)).toBe(once)
  })
})

describe('links', () => {
  it.each([
    ['openhr.com', 'https://openhr.com'],
    ['http://a.b', 'http://a.b'],
    ['jo@openhr.com', 'mailto:jo@openhr.com'],
    ['tel:+441234', 'tel:+441234'],
    ['not a link', null],
    ['javascript:x()', null],
    ['', null],
  ])('linkFor(%s) is %s', (text, href) => expect(linkFor(text)).toBe(href))

  it('links addresses once, without the full stop after them', () => {
    const linked = linkAddresses('<p>www.openhr.com. jo@openhr.com</p>')
    expect(linked).toBe(
      '<p><a href="https://www.openhr.com">www.openhr.com</a>. <a href="mailto:jo@openhr.com">jo@openhr.com</a></p>',
    )
    expect(linkAddresses(linked)).toBe(linked)
  })
})

it('knows an empty signature', () => {
  expect(isBlankSignature('<p><br></p>')).toBe(true)
  expect(isBlankSignature(`<p><img src="${PNG}"></p>`)).toBe(false)
})

it('names a copy, within the limit', () => {
  expect(copyName('Short')).toBe('Short(copy)')
  expect(copyName('x'.repeat(50))).toHaveLength(50)
})

it('ends an email with the one picked, none, or the default', () => {
  const list = [
    { id: 'a', isDefault: false },
    { id: 'b', isDefault: true },
  ] as Signature[]
  expect(signatureOf(list, undefined)?.id).toBe('b')
  expect(signatureOf(list, 'a')?.id).toBe('a')
  expect(signatureOf(list, 'gone')).toBeNull()
  expect(signatureOf(list, null)).toBeNull()
  expect(signatureOf(null, undefined)).toBeNull()
})
