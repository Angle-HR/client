const SEGMENTER =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('en', { granularity: 'grapheme' })
    : null

/**
 * Splits text into whole characters as people see them. `charAt` and `slice`
 * cut emoji and accented letters in half, which renders "�" and makes the
 * server and the browser disagree (a hydration error).
 */
function graphemes(text: string): string[] {
  if (SEGMENTER) return Array.from(SEGMENTER.segment(text), ({ segment }) => segment)
  return Array.from(text)
}

export { graphemes }
