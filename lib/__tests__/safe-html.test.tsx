import { act } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SafeHtml } from '@/components/safe-html'

import { safeHtml } from '../safe-html'

describe('safeHtml', () => {
  it.each([
    [
      'the editor’s own HTML',
      '<p>One<br>two &amp; three</p><h3>Role</h3><ul><li><b>A</b></li></ul>',
    ],
    ['a blank line someone left', '<p>One</p><p><br></p><p>Two</p>'],
    ['sections, and text outside any tag', '<section><p><strong>Hi</strong></p></section>loose'],
    ['spaces', '<p>a  b\n c&nbsp;d</p>'],
    [
      'web, email and phone links',
      '<a href="https://a.test/?x=1&amp;y=2">a</a><a href="mailto:a@b.test">b</a><a href="tel:+44">c</a>',
    ],
    ['tables', '<table><tbody><tr><td>1</td></tr></tbody></table>'],
    ['markup shown as text', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
  ])('leaves %s exactly as it was', (_, html) => {
    expect(safeHtml(html)).toBe(html)
  })

  it.each([
    ['attributes', '<p class="fixed inset-0" style="position:fixed" id="x">a</p>', '<p>a</p>'],
    ['handlers', '<b onmouseover="x()">a</b>', '<b>a</b>'],
    ['scripts and styles', 'a<script>x()</script><style>*{display:none}</style>', 'a'],
    ['images, which can run code or track who opens them', 'a<img src=x onerror="x()">', 'a'],
    ['forms, but not the text in them', '<form action="//e.test">a<input></form>', 'a'],
    ['SVG', '<svg><a href="javascript:x()"><text>q</text></a></svg>a', 'a'],
    ['unknown tags, but not the text in them', '<x-y onclick="x()"><span>a</span></x-y>', 'a'],
    ['hidden text', '<p hidden>secret</p><p style="display:none">secret</p>a', 'a'],
    ['comments', '<!-- note -->a', 'a'],
    [
      'HTML that changes meaning when read twice',
      '<noscript><p title="</noscript><img src=x onerror=x()>"></noscript>a',
      '"&gt;a',
    ],
  ])('removes %s', (_, html, clean) => {
    const out = safeHtml(html)
    expect(out).not.toMatch(/x\(\)|<img|secret|style|class/)
    if (!html.startsWith('<noscript')) expect(out).toBe(clean)
  })

  it.each([
    'javascript:x()',
    ' JaVaScRiPt:x()',
    'java\nscript:x()',
    '\u0001javascript:x()',
    'data:text/html,<script>x()</script>',
    'vbscript:x()',
    '//evil.test',
    '/dashboard',
  ])('a link to %j keeps its text and loses its address', (href) => {
    const a = document.createElement('a')
    a.setAttribute('href', href)
    a.textContent = 'Apply'
    expect(safeHtml(a.outerHTML)).toBe('<a>Apply</a>')
  })

  it('field names cannot stand in for the properties it reads', () => {
    const read = ['tagName', 'nodeType', 'childNodes', 'hidden', 'style', 'getAttribute']
    for (const name of [...read, 'removeAttribute', 'body', 'attributes']) {
      for (const attr of ['name', 'id']) {
        const html = `<p>Job</p><form ${attr}="${name}">Role<input ${attr}="${name}"></form>`
        expect(safeHtml(html), html).toBe('<p>Job</p>Role')
      }
    }
  })

  it('gives the same answer when run again', () => {
    for (const html of [
      '<p>a<p>b<div>c</p></div>',
      '<a href="https://a.test">x<a href="https://b.test">y</a></a>',
      '<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=1 onerror=x()&gt;">',
      '<svg></p><style><a id="</style><img src=1 onerror=x()>">',
    ]) {
      const once = safeHtml(html)
      expect(safeHtml(once)).toBe(once)
      expect(
        new DOMParser().parseFromString(once, 'text/html').querySelector('img, style'),
      ).toBeNull()
    }
  })
})

it('a page drawn on the server starts empty, then shows the cleaned HTML', async () => {
  const page = <SafeHtml html={'<p onclick="x()">Hello</p>'} />
  const root = document.createElement('div')
  root.innerHTML = renderToString(page)
  expect(root.innerHTML).toBe('<div></div>')
  const errors: unknown[] = []
  await act(async () => void hydrateRoot(root, page, { onRecoverableError: (e) => errors.push(e) }))
  expect(root.innerHTML).toBe('<div><p>Hello</p></div>')
  expect(errors).toEqual([])
})
