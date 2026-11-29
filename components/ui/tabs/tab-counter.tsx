import { formatCount } from '../shared/format-count'

/**
 * Figma's Tab/.Subcomponents/counter (10046:348910): "· 12" after a label.
 * Tab items and segmented control items both use it. Values in tabs.figma.ts
 * (TAB_COUNTER).
 *
 * The separator is U+00B7: the design's U+22C5 is outside the Latin subset
 * Inter is loaded with, so it would fall back to a wider system glyph.
 */
function TabCounter({ count }: { count: number }) {
  return (
    // Figma: Inter/Caption/M/Regular, dot and number 3px apart, both
    // text/Tetiary in every state, both trimmed to cap height.
    <span className="flex items-center gap-[3px] text-caption-m font-normal text-text-tertiary">
      <span aria-hidden="true" className="text-trim-cap">
        ·
      </span>
      <span className="text-trim-cap">{formatCount(count)}</span>
    </span>
  )
}

export { TabCounter }
