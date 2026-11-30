// Icon or avatar container, copied from Figma (Open HR, Components page,
// Avatar section, "avatar/Icon or avatar container", 1085:25568), read
// 30 Nov 2026: 20 variants, Wrapped ? Yes | no × 🔄 Type Icon | avatar & image
// × size XX-Small | X-Small | Small | Medium | Large. Figma's default is
// Wrapped no, Icon, XX-Small. No prototype motion, no description.
// It holds an icon or an avatar at a set size. Wrapped puts it on a faint
// rounded square (bg/Transparent/light, clipping), centred with even padding.
// Unwrapped is the bare content box. In Figma the icon is ellipsis-horizontal
// (solid) in text/Tetiary, and the avatar is Avatar, square, initials "L",
// green, at the size below.
// In use: List Item content (Icon, Small and X-Small, both ways), the file
// upload item (avatar, Medium, both ways), Text button (avatar, XX-Small,
// unwrapped, 80 instances), the company selector and file type items (avatar,
// Small, unwrapped), and many flow frames.
// Tests in components/ui/__tests__/avatar-icon-figma.test.tsx.

type AvatarIconSize = 'xxs' | 'xs' | 'sm' | 'md' | 'lg'
type AvatarIconType = 'icon' | 'avatar'

interface AvatarIconSpec {
  /** The icon's or avatar's box. */
  content: number
  /** Unwrapped, the container's own box, when it isn't the content's size. */
  box?: number
  /** Wrapped: the square, its padding all round, and its corners. */
  wrapped: { size: number; padding: number; radius: number }
}

/** Figma's size names. */
const AVATAR_ICON_SIZE_NAMES: Record<AvatarIconSize, string> = {
  xxs: 'XX-Small',
  xs: 'X-Small',
  sm: 'Small',
  md: 'Medium',
  lg: 'Large',
}

/**
 * Every variant. Padding is Spacing/padding/xs-1px, xs-4px, xs-5px, sm-6px
 * or sm-8px; corners Spacing/radius/xs-4px, sm-5px or sm-7px.
 * Figma oddities, kept:
 * - Icon, X-Small is 15px wrapped (a 13px icon), but avatar, X-Small is 16px
 *   (a 14px avatar). Every other size is the same both types.
 * - Icon, X-Small unwrapped is a 12px box with the 13px icon centred in it,
 *   half a pixel over each edge (the instance sits at -0.5, -0.5).
 * - At XX-Small and X-Small the wrapped corners are 5px round an icon but 4px
 *   round an avatar.
 */
const AVATAR_ICON_SIZES: Record<AvatarIconType, Record<AvatarIconSize, AvatarIconSpec>> = {
  icon: {
    xxs: { content: 12, wrapped: { size: 14, padding: 1, radius: 5 } },
    xs: { content: 13, box: 12, wrapped: { size: 15, padding: 1, radius: 5 } },
    sm: { content: 14, wrapped: { size: 24, padding: 5, radius: 7 } },
    md: { content: 20, wrapped: { size: 32, padding: 6, radius: 7 } },
    lg: { content: 24, wrapped: { size: 40, padding: 8, radius: 7 } },
  },
  avatar: {
    xxs: { content: 12, wrapped: { size: 14, padding: 1, radius: 4 } },
    xs: { content: 14, wrapped: { size: 16, padding: 1, radius: 4 } },
    sm: { content: 16, wrapped: { size: 24, padding: 4, radius: 7 } },
    md: { content: 20, wrapped: { size: 32, padding: 6, radius: 7 } },
    lg: { content: 24, wrapped: { size: 40, padding: 8, radius: 7 } },
  },
}

/**
 * Wrapped: bg/Transparent/light (black 4%, white 6% dark), no stroke, no
 * shadow, clipping its content. The icon is text/Tetiary.
 */
const AVATAR_ICON_LOOK = {
  fill: 'bg-transparent-light',
  clips: true,
  icon: 'text-tertiary',
} as const

/** Figma's values, light and dark. */
const AVATAR_ICON_COLOURS: Record<string, readonly [string, string]> = {
  'bg-transparent-light': ['#000000 4%', '#ffffff 6%'],
  'text-tertiary': ['#999999', '#818181'],
}

export { AVATAR_ICON_COLOURS, AVATAR_ICON_LOOK, AVATAR_ICON_SIZE_NAMES, AVATAR_ICON_SIZES }
export type { AvatarIconSize, AvatarIconSpec, AvatarIconType }
