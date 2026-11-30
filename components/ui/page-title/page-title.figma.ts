// Page-titles, copied from Figma (Open HR, Components page, "Page-titles",
// 1666:28879), read 30 Nov 2026: 3 variants, state Main | Sub | Others, and a
// text property (✏️ Text, "Text"). No prototype motion, no description.
// The big coloured labels over the flow pages' frames: 213 instances, across
// every flow page. A box that hugs its text, 14px padding all round
// (padding/padding-xl-14), square corners, white Inter Semi Bold with
// -0.44px tracking (Typography/letter spacing/ls-44px-) on the line height
// Figma calls auto, no trim. Only the fill and the text size change.
// Tests in components/ui/__tests__/page-title-figma.test.tsx.

type PageTitleState = 'main' | 'sub' | 'others'

const PAGE_TITLE_BOX = {
  padding: 14,
  radius: 0,
  text: { family: 'Inter', weight: 600, tracking: -0.44, lineHeight: 'auto', token: 'white' },
} as const

/** Each state's fill (a colour primitive, the same in light and dark) and text size. */
const PAGE_TITLE_STATES: Record<PageTitleState, { figma: string; fill: string; fontSize: number }> =
  {
    main: { figma: 'Main', fill: 'blue-8', fontSize: 70 },
    sub: { figma: 'Sub', fill: 'fuchsia-1', fontSize: 60 },
    others: { figma: 'Others', fill: 'green-3', fontSize: 50 },
  }

/** Figma's values. Primitives, so the same in dark. */
const PAGE_TITLE_COLOURS: Record<string, string> = {
  'blue-8': '#3e63dd',
  'fuchsia-1': '#3b0a2a',
  'green-3': '#133929',
  white: '#ffffff',
}

export { PAGE_TITLE_BOX, PAGE_TITLE_COLOURS, PAGE_TITLE_STATES }
export type { PageTitleState }
