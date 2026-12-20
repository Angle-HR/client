// Status, copied from Figma (Open HR, Components page, "🟤 Status"
// 9253:302366), read 30 Nov 2026. A component set of 15 variants:
// "📝 With Subtext" Yes | No × Status 🟢 Success | 🟡 Warning | 🔴 Error |
// 🔵 Info | ⚪ Neutral × Size Medium | Small (Small has no subtext variants),
// plus the text properties "✏️ Title" and "📝 SubText". No hover, no
// prototype: it's a label.
// In use: "Authorized to work" on the candidate profile (Success, Medium),
// the Publish step's compliance result (9270:394633: Compliant, Not
// Compliant, Company account is still unverified, each with bullets), and
// the email templates ("Invalid email address", Error Small; "Sending" and
// "Delivered", Neutral Small with their own icons).
// Values are the token names Figma binds, as CSS variable suffixes. Tests in
// components/ui/__tests__/status-figma.test.tsx check the code against this.

type StatusKind = 'success' | 'warning' | 'error' | 'info' | 'neutral'
type StatusSize = 'medium' | 'small'

interface StatusKindSpec {
  figma: string
  /** Gap between icon and title with the subtext, where it differs from the size's. */
  gapWithSubtext?: number
  /** Solid icon file in /public/dashboard/icons. */
  icon: string
  /** The icon's fill. */
  iconToken: string
  /** The title's fill. */
  textToken: string
}

/**
 * Per Status. Only Success has its own icon (check-badge); Warning, Error,
 * Info and Neutral all use "exclamation-triangle, error" (Figma oddity, kept:
 * Info and Neutral show a warning triangle). Neutral uses text/Secondary for
 * both. With Subtext = Yes, Neutral nests the No variant instead of its own
 * row, so its gap stays 4 where the others have 3 (Figma oddity, kept).
 */
const STATUS_KINDS: Record<StatusKind, StatusKindSpec> = {
  success: {
    figma: '🟢 Success',
    icon: 'check-badge-solid',
    iconToken: 'bg-status-icon-success',
    textToken: 'text-status-success',
  },
  warning: {
    figma: '🟡 Warning',
    icon: 'exclamation-triangle-solid',
    iconToken: 'bg-status-icon-warning',
    textToken: 'text-status-warning',
  },
  error: {
    figma: '🔴 Error',
    icon: 'exclamation-triangle-solid',
    iconToken: 'bg-status-icon-error',
    textToken: 'text-status-error',
  },
  info: {
    figma: '🔵 Info',
    icon: 'exclamation-triangle-solid',
    iconToken: 'bg-status-icon-info',
    textToken: 'text-status-info',
  },
  neutral: {
    figma: '⚪ Neutral',
    gapWithSubtext: 4,
    icon: 'exclamation-triangle-solid',
    iconToken: 'text-secondary',
    textToken: 'text-secondary',
  },
}

interface StatusSizeSpec {
  /** Icon box; the glyph inside is 80% of it (11.2 and 8.8). */
  icon: number
  /** Gap between the icon and the title. */
  gap: number
  /** Gap when the subtext is shown (Medium only). */
  gapWithSubtext?: number
  /** Padding left and right of the whole thing. */
  paddingX: number
  /** Title text style, trimmed to cap height. */
  title: { style: string; size: number; lineHeight: number; weight: number }
  /** Row height: the icon's. */
  height: number
}

/**
 * - Medium: 14px icon, 4px to the title (3px with the subtext: Figma oddity,
 *   kept), Inter/Body/xS/Medium 12/19.2. The main component is a fixed 75px
 *   wide, but every instance in the product hugs or fills, so the code hugs.
 * - Small: 11px icon, no gap, 2px each side, Inter/Caption/M/Medium 11/17.6.
 *   Hugs.
 * The title is trimmed to cap height and centred on the icon.
 */
const STATUS_SIZES: Record<StatusSize, StatusSizeSpec> = {
  medium: {
    icon: 14,
    gap: 4,
    gapWithSubtext: 3,
    paddingX: 0,
    title: { style: 'Inter/Body/xS/Medium', size: 12, lineHeight: 19.2, weight: 500 },
    height: 14,
  },
  small: {
    icon: 11,
    gap: 0,
    paddingX: 2,
    title: { style: 'Inter/Caption/M/Medium', size: 11, lineHeight: 17.6, weight: 500 },
    height: 11,
  },
}

/**
 * "📝 With Subtext = Yes" (Medium only): the subtext sits 12px under the row.
 * It's Inter/Body/xS/Regular 12/19.2 in text/Secondary, trimmed to cap height
 * above the first line and to the baseline below the last, and it's a Figma
 * bulleted list (one bullet per line of the text, no space between them):
 * - the text starts 18px in, and wrapped lines line up with it;
 * - the bullet is a 3.75px dot, 7.13px from the left (centred in the 18px),
 *   its bottom 1.33px above the baseline, in the text's colour.
 */
const STATUS_SUBTEXT = {
  gap: 12,
  style: 'Inter/Body/xS/Regular',
  size: 12,
  lineHeight: 19.2,
  weight: 400,
  token: 'text-secondary',
  list: 'unordered',
  indent: 18,
  itemSpacing: 0,
  bullet: { size: 3.75, left: 7.13, aboveBaseline: 1.33 },
} as const

/** Light and dark values Figma resolves to (checked 30 Nov 2026). */
const STATUS_COLOURS = {
  'bg-status-icon-success': ['#4cc38a', '#4cc38a'],
  'bg-status-icon-warning': ['#f0c000', '#f0c000'],
  'bg-status-icon-error': ['#e5484d', '#e5484d'],
  'bg-status-icon-info': ['#3e63dd', '#3e63dd'],
  'text-status-success': ['#18794e', '#4cc38a'],
  'text-status-warning': ['#946800', '#f0c000'],
  'text-status-error': ['#e5484d', '#e5484d'],
  'text-status-info': ['#3e63dd', '#3e63dd'],
  'text-secondary': ['#666666', '#b3b3b3'],
} as const

export { STATUS_COLOURS, STATUS_KINDS, STATUS_SIZES, STATUS_SUBTEXT }
export type { StatusKind, StatusKindSpec, StatusSize, StatusSizeSpec }
