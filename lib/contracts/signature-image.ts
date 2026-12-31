/** Figma's signature pad, 619 by 173, with its guide line (11311:259062). */
const PAD = { width: 619, height: 173, line: 135, left: 60, right: 560 }

/** Signatures are kept in dark ink; in dark mode the page inverts them. */
const INK = '#1c1c1c'
const STROKE = 4

interface Point {
  x: number
  y: number
}
type Stroke = ReadonlyArray<Point>

const at = (value: number): string => String(Math.round(value * 10) / 10)

/** A stroke as a smooth line: curves through the middle of each pair of points. */
function strokePath(stroke: Stroke): string {
  const [first, ...rest] = stroke
  if (!first) return ''
  // A dot: a line of no length, which its round ends make visible.
  if (rest.length === 0) return `M${at(first.x)} ${at(first.y)}h0`
  let path = `M${at(first.x)} ${at(first.y)}`
  rest.forEach((point, index) => {
    const next = rest[index + 1]
    path += next
      ? `Q${at(point.x)} ${at(point.y)} ${at((point.x + next.x) / 2)} ${at((point.y + next.y) / 2)}`
      : `L${at(point.x)} ${at(point.y)}`
  })
  return path
}

const svgUrl = (viewBox: string, content: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${content}</svg>`,
  )}`

/** What was drawn, cut to its edges. */
function drawnSignature(strokes: ReadonlyArray<Stroke>): string {
  const points = strokes.flat()
  if (points.length === 0) return ''
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const left = Math.min(...xs) - STROKE
  const top = Math.min(...ys) - STROKE
  const width = Math.max(...xs) + STROKE - left
  const height = Math.max(...ys) + STROKE - top
  return svgUrl(
    [left, top, width, height].map(at).join(' '),
    `<path d="${strokes.map(strokePath).join('')}" fill="none" stroke="${INK}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"/>`,
  )
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

/** A typed name. `width` is how wide it was on the pad. */
function typedSignature(name: string, width: number): string {
  const text = name.trim().replace(/[&<>"]/g, (mark) => ENTITIES[mark] ?? mark)
  if (!text) return ''
  return svgUrl(
    `0 0 ${at(width + 8)} 32`,
    `<text x="4" y="23" textLength="${at(width)}" lengthAdjust="spacingAndGlyphs" font-family="Inter, system-ui, sans-serif" font-size="21" font-weight="600" fill="${INK}">${text}</text>`,
  )
}

const MAX_MB = 5

/** What is wrong with a picked picture, or null. */
function pictureProblem(file: File): string | null {
  if (!['image/jpeg', 'image/png'].includes(file.type)) return 'Choose a JPEG or PNG image'
  if (file.size > MAX_MB * 1024 * 1024) return `It has to be under ${MAX_MB} MB`
  return null
}

function readPicture(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('The image could not be read'))
    reader.readAsDataURL(file)
  })
}

export {
  MAX_MB,
  PAD,
  STROKE,
  drawnSignature,
  pictureProblem,
  readPicture,
  strokePath,
  typedSignature,
}
export type { Point, Stroke }
