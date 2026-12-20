// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { buildFeedbackMailto } from '../feedback'

describe('buildFeedbackMailto', () => {
  it('targets support and prefills the request id', () => {
    const url = buildFeedbackMailto({ requestId: 'abc123' })
    expect(url.startsWith('mailto:support@tryopenhr.com?')).toBe(true)
    expect(decodeURIComponent(url)).toContain('Error/request id: abc123')
  })

  it('puts a written message first, above the page details', () => {
    const url = buildFeedbackMailto({
      subject: 'Open HR support',
      message: '  I can’t see my jobs \n',
    })
    expect(url).toContain(`subject=${encodeURIComponent('Open HR support')}`)
    const body = decodeURIComponent(url.split('body=')[1] ?? '')
    expect(body.startsWith('I can’t see my jobs\n\n---\n')).toBe(true)
  })

  it('leaves room to type when there is no message', () => {
    const body = decodeURIComponent(buildFeedbackMailto().split('body=')[1] ?? '')
    expect(body.startsWith('\n\n---\n')).toBe(true)
  })
})
