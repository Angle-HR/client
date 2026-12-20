// The tooltip's outline: Figma's Union of the box and its arrow as one path,
// for a box of any size, so one stroke runs round both (tooltip.figma.ts).
//
// It's worked out for an arrow pointing left, traced clockwise, then turned
// to face the other ways: mirrored for Right (as Figma draws it), turned a
// quarter for Top and Down.

import {
  TOOLTIP_SHAPE,
  TOOLTIP_SIZES,
  type TooltipDirection,
  type TooltipSize,
} from './tooltip.figma'

type Point = readonly [number, number]
type Segment = { readonly command: 'M' | 'L' | 'C'; readonly points: readonly Point[] }

const A = TOOLTIP_SHAPE.arrowDepth

/** Figma's corner curve: the control points sit 0.4477 of the radius in from the corner. */
const KAPPA = 1 - 2.68629 / 6

/**
 * The arrow from Figma (the Shape's geometry), pointing left. Each point is
 * [distance from the tip, offset from the edge's middle], traced up the
 * left edge: from the edge below the middle, round the tip, back to the edge
 * above it. It meets the edge 5.25px below and 5.21px above the middle.
 */
const ARROW: readonly Segment[] = [
  { command: 'L', points: [[A, 5.252]] },
  {
    command: 'C',
    points: [
      [5.67497, 5.0237],
      [5.65021, 4.7956],
      [5.57422, 4.5801],
    ],
  },
  {
    command: 'C',
    points: [
      [5.3704, 4.0021],
      [5.02129, 3.4832],
      [4.55762, 3.0752],
    ],
  },
  { command: 'L', points: [[3.75488, 2.3691]] },
  {
    command: 'C',
    points: [
      [3.48338, 2.1302],
      [3.19076, 1.9166],
      [2.88086, 1.7305],
    ],
  },
  { command: 'L', points: [[0, 0]] },
  { command: 'L', points: [[3.34668, -2.0098]] },
  { command: 'L', points: [[4.35742, -2.8008]] },
  {
    command: 'C',
    points: [
      [4.95732, -3.2703],
      [5.39312, -3.9141],
      [5.60742, -4.6387],
    ],
  },
  {
    command: 'C',
    points: [
      [5.66242, -4.8246],
      [5.68001, -5.0181],
      [A, -5.2119],
    ],
  },
]

/**
 * Small, Left or Right: the box is 22px tall with 6px corners, so the straight
 * edge (10px) is shorter than the arrow (10.46px) and the arrow runs into the
 * corners. Figma's Union for that end, from the bottom edge to the top edge,
 * in the same [from the tip, from the middle] points.
 */
const SMALL_SIDE_END: readonly Segment[] = [
  { command: 'L', points: [[11.6934, 11]] },
  {
    command: 'C',
    points: [
      [8.5265, 11],
      [5.93461, 8.5464],
      [5.71094, 5.4365],
    ],
  },
  { command: 'L', points: [[5.70996, 5.4365]] },
  {
    command: 'C',
    points: [
      [5.68916, 5.1471],
      [5.67072, 4.8538],
      [5.57422, 4.5801],
    ],
  },
  {
    command: 'C',
    points: [
      [5.3704, 4.0021],
      [5.02129, 3.4832],
      [4.55762, 3.0752],
    ],
  },
  { command: 'L', points: [[3.75488, 2.3691]] },
  {
    command: 'C',
    points: [
      [3.48338, 2.1302],
      [3.19076, 1.9166],
      [2.88086, 1.7305],
    ],
  },
  { command: 'L', points: [[0, 0]] },
  { command: 'L', points: [[3.34668, -2.00977]] },
  { command: 'L', points: [[4.35742, -2.80078]] },
  {
    command: 'C',
    points: [
      [4.95732, -3.27028],
      [5.39312, -3.91407],
      [5.60742, -4.63867],
    ],
  },
  {
    command: 'C',
    points: [
      [5.64252, -4.75735],
      [5.6628, -4.87909],
      [5.67676, -5.00195],
    ],
  },
  { command: 'L', points: [[5.70605, -5.37207]] },
  {
    command: 'C',
    points: [
      [5.89823, -8.51244],
      [8.50463, -11],
      [11.6934, -11],
    ],
  },
]

/**
 * The outline with the arrow on the left, for a box `length` long along the
 * arrow's edge and `depth` across it. The tip is at x 0, the box from x A.
 */
function leftOutline(depth: number, length: number, radius: number, smallSide: boolean) {
  const r = Math.min(radius, depth / 2, length / 2)
  const k = r * KAPPA
  const right = A + depth
  const middle = length / 2
  const fromTip = (segments: readonly Segment[]) =>
    segments.map(({ command, points }) => ({
      command,
      points: points.map(([u, v]) => [u, middle + v] as Point),
    }))

  const segments: Segment[] = [
    { command: 'M', points: [[A + r, 0]] },
    { command: 'L', points: [[right - r, 0]] },
    {
      command: 'C',
      points: [
        [right - r + k, 0],
        [right, r - k],
        [right, r],
      ],
    },
    { command: 'L', points: [[right, length - r]] },
    {
      command: 'C',
      points: [
        [right, length - r + k],
        [right - r + k, length],
        [right - r, length],
      ],
    },
    { command: 'L', points: [[A + r, length]] },
  ]
  if (smallSide) {
    segments.push(...fromTip(SMALL_SIDE_END))
  } else {
    segments.push(
      {
        command: 'C',
        points: [
          [A + r - k, length],
          [A, length - r + k],
          [A, length - r],
        ],
      },
      ...fromTip(ARROW),
      { command: 'L', points: [[A, r]] },
      {
        command: 'C',
        points: [
          [A, r - k],
          [A + r - k, 0],
          [A + r, 0],
        ],
      },
    )
  }
  return segments
}

const round = (n: number) => {
  const value = Math.round(n * 1e4) / 1e4
  return Object.is(value, -0) ? '0' : String(value)
}

interface TooltipOutline {
  /** The path, in the SVG's own coordinates. */
  d: string
  /** The SVG's size: the box plus the arrow on its side. */
  width: number
  height: number
  /** Where the SVG sits against the box's top-left corner. */
  left: number
  top: number
}

/**
 * The tooltip's shape for a box `width` × `height` (padding included),
 * pointing `direction`.
 */
function tooltipOutline(
  size: TooltipSize,
  direction: TooltipDirection,
  width: number,
  height: number,
): TooltipOutline {
  const radius = TOOLTIP_SIZES[size].radius
  const across = direction === 'left' || direction === 'right'
  // Along the arrow's edge, and across the box from it.
  const length = across ? height : width
  const depth = across ? width : height
  const smallSide = size === 'small' && across && length < 2 * radius + 5.252 + 5.2119
  const segments = leftOutline(depth, length, radius, smallSide)

  const turn: Record<TooltipDirection, (p: Point) => Point> = {
    left: ([x, y]) => [x, y],
    right: ([x, y]) => [A + width - x, y],
    top: ([x, y]) => [width - y, x],
    down: ([x, y]) => [y, A + height - x],
  }
  const d =
    segments
      .map(
        ({ command, points }) =>
          command + points.map((p) => turn[direction](p).map(round).join(' ')).join(' '),
      )
      .join(' ') + ' Z'

  return {
    d,
    width: across ? width + A : width,
    height: across ? height : height + A,
    left: direction === 'left' ? -A : 0,
    top: direction === 'top' ? -A : 0,
  }
}

export { tooltipOutline }
export type { TooltipOutline }
