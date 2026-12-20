import type { ReactNode } from 'react'

interface AvatarPairProps {
  /** The 44px avatar: usually the person. */
  primary: ReactNode
  /** The 16px avatar on its bottom-right corner: usually their company or country. */
  secondary: ReactNode
  className?: string
}

/** Two avatars as one: Figma's avatar/avatar-pair (707:47814). */
function AvatarPair({ primary, secondary, className = '' }: AvatarPairProps) {
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <span className="size-[44px]">{primary}</span>
      {/* Figma draws nothing around the small avatar: no ring or cut-out. */}
      <span className="absolute -right-[2px] -bottom-[2px] inline-flex size-[16px]">
        {secondary}
      </span>
    </span>
  )
}

export { AvatarPair }
export type { AvatarPairProps }
