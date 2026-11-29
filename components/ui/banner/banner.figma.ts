// Banners, copied from Figma (Open HR, page "Banner & Notifications"):
// - Banner/small, node 2785:34165: 16 variants (outline Yes/No × state ×
//   With button), plus a "close button" boolean and the text.
// - Banner/info, node 4333:38604: one variant, a note with a blue left rule.
// - Banner/Large, node 7923:246932: 6 states, plus booleans for the icon,
//   sub-text, top button, close button and the button group.
// - logo, node 5165:104242 (24px, 40px, Favicon). Node 2672:38472 is an older
//   copy of the same set without the favicon.
// Values are the token names Figma binds, as CSS variable suffixes. Tests in
// components/ui/__tests__/banner-figma.test.tsx check the code against this.

type BannerSmallFigmaState = 'rest' | 'success' | 'error' | 'info'

/** Figma's names for the code's states. Figma's default is Success. */
const BANNER_SMALL_FIGMA_NAMES: Record<BannerSmallFigmaState, string> = {
  rest: '⚪ Neutral',
  success: '✅ Success',
  error: '🔴 Error',
  info: '🔵 Info',
}

/**
 * Banner/small layout, the same in every variant: 30px tall, 10px corners,
 * 3px on the right, and 8px between the message, Undo and close only when
 * there's an Undo. The message is 8px all round with 4px between the 14px
 * icon and the text, which is trimmed to cap height (9px) and centred.
 */
const BANNER_SMALL_LAYOUT = {
  height: 30,
  radius: 10,
  paddingRight: 3,
  gapWithButton: 8,
  message: { padding: 8, gap: 4 },
  icon: { box: 14, glyph: 11.2 },
  text: { style: 'Inter/Body/S/Medium', size: 13, weight: 500, height: 9 },
  /** A 1px stroke inside, when outline is Yes. It doesn't move the content. */
  stroke: { width: 1, align: 'inside' },
} as const

interface BannerSmallLook {
  bg: string
  /** Only drawn when outline is Yes. */
  border: string
  text: string
  /** The icon has its own colour, not the text's. */
  icon: string
}

/** Every state at both outline settings. */
const BANNER_SMALL_STATES: Record<
  BannerSmallFigmaState,
  { outline: BannerSmallLook; noOutline: BannerSmallLook }
> = {
  rest: {
    outline: {
      bg: 'bg-banner-neutral',
      border: 'border-banner-neutral',
      text: 'text-banner-neutral-bd',
      icon: 'text-secondary',
    },
    noOutline: {
      bg: 'bg-banner-neutral',
      border: 'border-banner-neutral',
      text: 'text-banner-neutral',
      icon: 'text-secondary',
    },
  },
  success: {
    outline: {
      bg: 'bg-banner-success',
      border: 'border-banner-success',
      text: 'text-banner-success-bd',
      icon: 'text-success',
    },
    noOutline: {
      bg: 'bg-banner-success',
      border: 'border-banner-success',
      text: 'text-banner-success',
      icon: 'text-success',
    },
  },
  error: {
    outline: {
      bg: 'bg-banner-error',
      border: 'border-banner-error',
      text: 'text-banner-error-bd',
      icon: 'text-error',
    },
    noOutline: {
      bg: 'bg-banner-error',
      border: 'border-banner-error',
      text: 'text-banner-error',
      icon: 'text-error',
    },
  },
  // Info has a lighter fill of its own when outlined, and one text colour.
  info: {
    outline: {
      bg: 'bg-banner-info-outline',
      border: 'border-banner-info',
      text: 'text-banner-info',
      icon: 'text-banner-info',
    },
    noOutline: {
      bg: 'bg-banner-info',
      border: 'border-banner-info',
      text: 'text-banner-info',
      icon: 'text-banner-info',
    },
  },
}

/**
 * Icons, as files in public/dashboard/icons. Figma oddity, kept: with outline
 * No and an Undo button, the icon is the outline version (glyph 11.66px, the
 * triangle 12.37 × 11.22); every other variant uses the solid one (11.2px).
 */
const BANNER_SMALL_ICONS: Record<BannerSmallFigmaState, { solid: string; outline: string }> = {
  rest: { solid: 'information-circle-solid', outline: 'information-circle-outline' },
  success: { solid: 'check-badge-solid', outline: 'check-badge-outline' },
  error: { solid: 'exclamation-triangle-solid', outline: 'exclamation-triangle-outline' },
  info: { solid: 'information-circle-solid', outline: 'information-circle-outline' },
}

/** Undo: a Secondary button at 24px (50 × 24, 8px each side, 7px corners). */
const BANNER_SMALL_UNDO: Record<BannerSmallFigmaState, 'default' | 'red' | 'blue'> = {
  rest: 'default',
  success: 'default',
  error: 'red',
  info: 'blue',
}

/**
 * Close: the "💡 light-w-hover" Icon Button at 24px (icon text/Tetiary, a
 * faint fill on hover and press). Its x-circle (solid) glyph is 12.16px in the
 * 14px box, bigger than the usual 11.2px: the 16px file drawn at 15.2px.
 * Not in Figma yet (decided 28 Nov 2026): Figma has light-w-hover only on
 * outline Yes, Info, with Undo; the other 15 variants still use "💡 light"
 * there. Every variant uses light-w-hover in code.
 */
const BANNER_SMALL_CLOSE = {
  variant: 'light-w-hover',
  size: 24,
  icon: 'x-circle-solid',
  glyph: 12.16,
  maskSize: 15.2,
} as const

/**
 * Banner/info: a note with a 1px left rule (border/banner/Info, inside, not
 * counted in the layout), 4px top and bottom, 10px each side, 12px between
 * the title and the body. 384px wide in Figma; it fills its container in code.
 */
const BANNER_INFO = {
  padding: { top: 4, right: 10, bottom: 4, left: 10 },
  gap: 12,
  rule: { side: 'left', width: 1, token: 'border-banner-info' },
  title: { style: 'Inter/Body/S/Medium', size: 13, weight: 500, colour: 'text-blue-accent' },
  body: {
    style: 'Inter/Body/xS/Regular',
    size: 12,
    lineHeight: 19.2,
    weight: 400,
    colour: 'text-secondary',
  },
  /** Both texts are trimmed to cap height. */
  trim: 'cap',
} as const

type BannerLargeFigmaState = 'success' | 'info' | 'neutral' | 'loading' | 'warning' | 'error'

const BANNER_LARGE_FIGMA_NAMES: Record<BannerLargeFigmaState, string> = {
  success: '🟢 Success',
  info: '🔵 Info',
  neutral: '⚪ Neutral',
  loading: '⏳ Loading',
  warning: '🟠 Warning',
  error: '🔴 Error',
}

/**
 * Banner/Large. 300px wide, hugs its height (123px with everything shown).
 * bg/light, 10px corners, a 0.5px stroke inside (border/Transparent/medium)
 * that Figma counts in the layout, so the content starts 8.5px in. Shadow:
 * the "general shadow/medium" effect style (shadow-md).
 *
 * Top row: the icon and text, then the top button and close, top-aligned.
 * - Title wrapper: 5px top, right and bottom, 3px left, 7px between the 15px
 *   icon and the text.
 * - Text: 3px top and bottom, 3px left, 14px between the title and sub-text.
 *   Title Inter/Body/S/Semibold text/primary, sub-text Inter/Body/S/Regular
 *   text/Secondary, both trimmed to cap height. The sub-text is 240px wide
 *   with 6px under it, so it runs on under the top buttons.
 * - Top button: Button, Tertiary, Default, 24px ("Cancel", text/Tetiary).
 * - Close: Icon Button "💡 light-w-hover" at 24px (a faint fill on hover and
 *   press) with the x-mark (solid) 14px icon, text/Tetiary. It was "💡 light"
 *   until 28 Nov 2026.
 * Bottom row, right-aligned: 8px right and bottom, 6px between a secondary and
 * a primary Flow Button, both the 25px variant drawn 24px tall.
 */
const BANNER_LARGE_LAYOUT = {
  width: 300,
  padding: 8.5,
  radius: 10,
  bg: 'bg-light',
  stroke: { width: 0.5, token: 'border-transparent-medium', inLayout: true },
  shadow: 'shadow-md',
  titleWrapper: { padding: { top: 5, right: 5, bottom: 5, left: 3 }, gap: 7 },
  icon: 15,
  text: { padding: { top: 3, right: 0, bottom: 3, left: 3 }, gap: 14 },
  title: { style: 'Inter/Body/S/Semibold', colour: 'text-primary', height: 9 },
  subText: {
    style: 'Inter/Body/S/Regular',
    colour: 'text-secondary',
    width: 240,
    paddingBottom: 6,
  },
  topButton: { variant: 'tertiary', accent: 'default', height: 24, text: 'text-tertiary' },
  close: {
    variant: 'light-w-hover',
    height: 24,
    icon: 'x-mark-solid',
    iconBox: 14,
    colour: 'text-tertiary',
  },
  buttons: { padding: { right: 8, bottom: 8 }, gap: 6, height: 24, figmaHeight: 25 },
} as const

/**
 * The icon per state, 15px. Loading's spinner has two colours: seven dots in
 * text/banner/neutral and three in text/Tetiary.
 */
const BANNER_LARGE_ICONS: Record<
  BannerLargeFigmaState,
  { icon: string; colour: string; second?: string }
> = {
  success: { icon: 'check-circle-solid', colour: 'text-success' },
  info: { icon: 'info-solid', colour: 'text-banner-info' },
  neutral: { icon: 'info-solid', colour: 'text-banner-neutral' },
  loading: { icon: 'spinner-dual-solid', colour: 'text-banner-neutral', second: 'text-tertiary' },
  warning: { icon: 'exclamation-triangle-solid', colour: 'orange-4' },
  error: { icon: 'exclamation-triangle-solid', colour: 'text-banner-error' },
}

/** Figma's defaults for the booleans: everything is shown. */
const BANNER_LARGE_DEFAULTS = {
  showIcon: true,
  subText: true,
  topButton: true,
  close: true,
  buttonGroup: true,
  secondary: true,
  primary: true,
} as const

/**
 * logo (node 5165:104242). The mark and a bordered "OPEN HR" wordmark, side
 * by side with no gap, centred.
 * - Mark: the same vector at every size, 23.36px (24px) or 40.06px (40px).
 * - Wordmark: a 0.5px (0.858px at 40) stroke inside, border/Transparent/strong,
 *   that isn't counted in the layout. Each letter is its own text layer in
 *   Inter SemiBold, trimmed to cap height, in text/primary; Figma rounds each
 *   letter's width up to a whole pixel, then overlaps them by 0.7px (1.2px).
 * - Favicon: 32px, the mark on bg/primary.
 */
const LOGO = {
  sm: {
    height: 24,
    mark: 23.36,
    wordmark: {
      padding: { y: 4.4, x: 4 },
      radius: 6,
      stroke: 0.5,
      gap: 4,
      letterGap: -0.7,
      fontSize: 13,
      letters: { O: 11, P: 9, E: 8, N: 10, H: 10, R: 9 },
      height: 17.8,
    },
    width: 89.56,
  },
  lg: {
    height: 40,
    mark: 40.06,
    wordmark: {
      padding: { y: 7.547, x: 6.861 },
      radius: 10.291,
      stroke: 0.858,
      gap: 6.861,
      letterGap: -1.2,
      fontSize: 22.297,
      letters: { O: 18, P: 15, E: 14, N: 17, H: 17, R: 15 },
      height: 31.09,
    },
    width: 151.84,
  },
  favicon: { size: 32, bg: 'bg-primary' },
  colour: 'text-primary',
  stroke: 'border-transparent-strong',
} as const

export {
  BANNER_INFO,
  BANNER_LARGE_DEFAULTS,
  BANNER_LARGE_FIGMA_NAMES,
  BANNER_LARGE_ICONS,
  BANNER_LARGE_LAYOUT,
  BANNER_SMALL_CLOSE,
  BANNER_SMALL_FIGMA_NAMES,
  BANNER_SMALL_ICONS,
  BANNER_SMALL_LAYOUT,
  BANNER_SMALL_STATES,
  BANNER_SMALL_UNDO,
  LOGO,
}
export type { BannerLargeFigmaState, BannerSmallFigmaState }
