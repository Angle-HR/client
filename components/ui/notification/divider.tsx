type DividerWidth = 'hairline' | 'thin' | 'medium'

interface DividerProps {
  /** hairline is Figma's .5px, thin 1px, medium 1.5px. */
  width?: DividerWidth
  /** Only exists with width="medium" in Figma. */
  double?: boolean
  /** 2px on, 2px off. */
  dashed?: boolean
  /** 2px above and below the line. */
  padded?: boolean
  /** Not in Figma: Figma's dividers are all horizontal. */
  orientation?: 'horizontal' | 'vertical'
  className?: string
}

// All values from notification.figma.ts (DIVIDER, Figma node 3962:62431).
const WIDTH_PX: Record<DividerWidth, number> = { hairline: 0.5, thin: 1, medium: 1.5 }

// Figma oddity, kept: .5px uses border/transparent/medium, the others
// border/notification.
const strokeClasses: Record<DividerWidth, string> = {
  hairline: 'stroke-border-transparent-medium',
  thin: 'stroke-border-notification',
  medium: 'stroke-border-notification',
}

/**
 * Figma draws each line as a stroke centred on a 0-height vector, so it's an
 * SVG line here too: CSS borders can't set dash lengths, round thin widths
 * to whole pixels and sit inside their box.
 */
function Divider({
  width = 'thin',
  double = false,
  dashed = false,
  padded = false,
  orientation = 'horizontal',
  className = '',
}: DividerProps) {
  const stroke = WIDTH_PX[width]
  const isDouble = double && width === 'medium'
  // Figma's box: as tall as the line (0 at .5px), 2px for a double, or 0 plus
  // the 2px padding when padded. Lines are centred at these offsets in it.
  const box = isDouble ? 2 : padded || width === 'hairline' ? 0 : stroke
  const first = isDouble || padded || width === 'hairline' ? 0 : stroke / 2
  const centres = isDouble ? [first, first + 2] : [first]
  const vertical = orientation === 'vertical'
  // The SVG reaches half a line past the box each side (with negative margins,
  // so the layout keeps Figma's box), so nothing is clipped.
  const overhang = stroke / 2
  const svgStyle = vertical
    ? { width: box + stroke, marginInline: -overhang }
    : { height: box + stroke, marginBlock: -overhang }

  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 ${vertical ? 'self-stretch' : 'w-full'} ${padded ? (vertical ? 'px-[2px]' : 'py-[2px]') : ''} ${className}`}
    >
      {/* Upright, it takes the row's height without adding to it: an SVG with
          no height of its own is 150px, which made a row of text buttons
          160px tall. */}
      <svg
        className={`block shrink-0 overflow-visible ${vertical ? 'h-0 min-h-full' : 'w-full'} ${strokeClasses[width]}`}
        style={svgStyle}
      >
        {centres.map((centre) => {
          const at = centre + overhang
          return (
            <line
              key={centre}
              x1={vertical ? at : 0}
              x2={vertical ? at : '100%'}
              y1={vertical ? 0 : at}
              y2={vertical ? '100%' : at}
              strokeWidth={stroke}
              strokeDasharray={dashed ? '2 2' : undefined}
            />
          )
        })}
      </svg>
    </div>
  )
}

export { Divider }
export type { DividerProps, DividerWidth }
