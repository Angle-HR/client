import { describe, expect, it } from 'vitest'

import { descriptionHtml } from '@/lib/careers/description'

describe('descriptionHtml', () => {
  it('makes a line of bold text a heading', () => {
    expect(
      descriptionHtml(
        '<p>We sell.</p><p style="margin:0"><strong>The opportunity</strong></p><div><b>Pay &amp; perks</b><br></div>',
      ),
    ).toBe('<p>We sell.</p><h2>The opportunity</h2><h2>Pay &amp; perks</h2>')
  })

  it('leaves bold words in a sentence, bold sentences and empty lines alone', () => {
    for (const html of [
      '<p><strong>Pay</strong>: 30k</p>',
      '<p>About <strong>us</strong></p>',
      '<p><strong>Apply before Friday.</strong></p>',
      `<p><strong>${'long '.repeat(20)}</strong></p>`,
      '<p><strong> </strong></p>',
      '<h3>About us</h3>',
    ]) {
      expect(descriptionHtml(html)).toBe(html)
    }
  })

  it('still removes anything unsafe', () => {
    expect(descriptionHtml('<p><strong onclick="x()">Hi</strong></p><script>x()</script>')).toBe(
      '<h2>Hi</h2>',
    )
  })
})
