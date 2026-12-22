// @vitest-environment node
import { expect, it } from 'vitest'

import { safeHtml } from '../safe-html'

it('returns nothing where there is no browser to check the HTML', () => {
  expect(typeof document).toBe('undefined')
  expect(safeHtml('<p>Hello</p>')).toBe('')
})
