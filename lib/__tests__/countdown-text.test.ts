import { expect, it } from 'vitest'

import { countdownText } from '@/lib/use-countdown'

it.each([
  [289, '4 Mins 49 Secs'],
  [120, '2 Mins'],
  [61, '1 Min 1 Sec'],
  [60, '1 Min'],
  [59, '59 Secs'],
  [1, '1 Sec'],
  [0, '0 Secs'],
])('says %i seconds as %s', (seconds, text) => {
  expect(countdownText(seconds)).toBe(text)
})
