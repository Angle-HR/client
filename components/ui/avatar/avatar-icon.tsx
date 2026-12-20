import type { AvatarIconSize, AvatarIconType } from './avatar-icon.figma'
import type { HTMLAttributes, ReactNode } from 'react'

// All values from avatar-icon.figma.ts (Figma 1085:25568). Class strings are
// spelled out so Tailwind can see them.

/** The icon's or avatar's box. */
const CONTENT: Record<AvatarIconType, Record<AvatarIconSize, string>> = {
  icon: {
    xxs: 'size-[12px]',
    xs: 'size-[13px]',
    sm: 'size-[14px]',
    md: 'size-[20px]',
    lg: 'size-[24px]',
  },
  avatar: {
    xxs: 'size-[12px]',
    xs: 'size-[14px]',
    sm: 'size-[16px]',
    md: 'size-[20px]',
    lg: 'size-[24px]',
  },
}

/** Unwrapped: the container is the content's box, except Icon, X-Small. */
const BARE: Record<AvatarIconType, Record<AvatarIconSize, string>> = {
  icon: {
    xxs: 'size-[12px]',
    // Figma oddity, kept: a 12px box with the 13px icon half a pixel over each edge.
    xs: 'size-[12px]',
    sm: 'size-[14px]',
    md: 'size-[20px]',
    lg: 'size-[24px]',
  },
  avatar: CONTENT.avatar,
}

/** Wrapped: even padding and corners round the content, on bg/Transparent/light. */
const WRAPPED: Record<AvatarIconType, Record<AvatarIconSize, string>> = {
  icon: {
    xxs: 'p-[1px] rounded-sm-5',
    xs: 'p-[1px] rounded-sm-5',
    sm: 'p-[5px] rounded-sm-7',
    md: 'p-[6px] rounded-sm-7',
    lg: 'p-[8px] rounded-sm-7',
  },
  avatar: {
    xxs: 'p-[1px] rounded-xs-4',
    xs: 'p-[1px] rounded-xs-4',
    sm: 'p-[4px] rounded-sm-7',
    md: 'p-[6px] rounded-sm-7',
    lg: 'p-[8px] rounded-sm-7',
  },
}

interface AvatarIconProps extends HTMLAttributes<HTMLSpanElement> {
  /**
   * Figma's size. The content box is, for an icon and an avatar:
   * `xxs` 12 and 12, `xs` 13 and 14, `sm` 14 and 16, `md` 20 and 20, `lg` 24 and 24px.
   */
  size?: AvatarIconSize
  /** `icon` draws its icon in text/Tetiary; `avatar` holds an Avatar. */
  type?: AvatarIconType
  /** Puts it on a faint rounded square. */
  wrapped?: boolean
  /** The icon (a `MaskIcon`) or `Avatar`, at the content size. */
  children: ReactNode
}

/**
 * Figma's "avatar/Icon or avatar container": an icon or avatar at a set size,
 * bare or on a faint rounded square.
 */
function AvatarIcon({
  size = 'xxs',
  type = 'icon',
  wrapped = false,
  children,
  className = '',
  ...props
}: AvatarIconProps) {
  const colour = type === 'icon' ? 'text-text-tertiary' : ''
  const box = wrapped
    ? `${WRAPPED[type][size]} overflow-hidden bg-bg-transparent-light`
    : BARE[type][size]

  return (
    <span
      data-size={size}
      data-type={type}
      className={`inline-flex shrink-0 items-center justify-center ${box} ${colour} ${className}`}
      {...props}
    >
      <span className={`inline-flex shrink-0 items-center justify-center ${CONTENT[type][size]}`}>
        {children}
      </span>
    </span>
  )
}

export { AvatarIcon }
export type { AvatarIconProps, AvatarIconSize, AvatarIconType }
