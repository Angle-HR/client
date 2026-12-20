import { formatCount } from '../shared/format-count'

import { Avatar } from './avatar'
import { AVATAR_STACK_MORE, AVATAR_STACK_OVERLAP, type StackDensity } from './avatar-stack.figma'

import type { AvatarSize } from './avatar'
import type { ReactNode } from 'react'

interface AvatarStackProps {
  /** Avatars at the stack's size, usually circular <Avatar>s. */
  children: ReactNode[]
  size?: AvatarSize
  density?: StackDensity
  /** How many faces to show before the "more" tile. */
  maxVisible?: number
  showOverflow?: boolean
  /**
   * Replaces the "more" tile and always shows it, on top, as Figma's "with
   * more" stacks do: e.g. a button to add someone (the candidate panel's
   * Assigned swaps the tile for a blue plus, 10670:729761).
   */
  more?: ReactNode
  className?: string
}

// Overlap per size and density, from AVATAR_STACK_OVERLAP (Figma 709:48349).
// Spelled out so Tailwind can see the classes.
const overlap: Record<StackDensity, Record<AvatarSize, string>> = {
  standard: {
    12: '-ml-[4px]',
    14: '-ml-[4px]',
    16: '-ml-[4px]',
    18: '-ml-[4px]',
    20: '-ml-[6px]',
    24: '-ml-[8px]',
    32: '-ml-[14px]',
    44: '-ml-[16px]',
  },
  tight: {
    12: '-ml-[6px]',
    14: '-ml-[6px]',
    16: '-ml-[8px]',
    18: '-ml-[8px]',
    20: '-ml-[10px]',
    24: '-ml-[12px]',
    32: '-ml-[16px]',
    44: '-ml-[24px]',
  },
}

/**
 * Not in Figma: each covered avatar has a thin crescent cut out where its
 * neighbour overlaps it, so the faces read as separate discs on any
 * background (Linear's stacks do the same). A ring in the page colour would
 * break on hover fills; a mask doesn't.
 */
const CUT: Record<AvatarSize, number> = {
  12: 1,
  14: 1,
  16: 1,
  18: 1,
  20: 1.5,
  24: 1.5,
  32: 2,
  44: 2,
}

function cutOut(size: AvatarSize, density: StackDensity, side: 'left' | 'right') {
  const step = size - AVATAR_STACK_OVERLAP[density][size]
  const radius = size / 2 + CUT[size]
  const x = side === 'right' ? `calc(50% + ${step}px)` : `calc(50% - ${step}px)`
  const mask = `radial-gradient(circle at ${x} 50%, transparent ${radius}px, #000 ${radius + 0.5}px)`
  return { maskImage: mask, WebkitMaskImage: mask }
}

function AvatarStack({
  children,
  size = 24,
  density = 'standard',
  maxVisible = 4,
  showOverflow = true,
  more,
  className = '',
}: AvatarStackProps) {
  const items = Array.isArray(children) ? children : [children]
  const visible = items.slice(0, maxVisible)
  const hidden = items.length - visible.length
  const withMore = Boolean(more) || (showOverflow && hidden > 0)
  const gap = overlap[density][size]

  return (
    <span className={`inline-flex items-center ${className}`}>
      {visible.map((child, i) => (
        <span
          key={i}
          className={`relative inline-flex ${i > 0 ? gap : ''}`}
          // Figma: with the "more" tile each later face sits on top; without
          // it, the first face is on top.
          style={{
            zIndex: withMore ? i + 1 : visible.length - i,
            // With the tile, the next disc (or the tile) covers each face's
            // right side; without it, the face before covers its left.
            ...(withMore
              ? cutOut(size, density, 'right')
              : i > 0
                ? cutOut(size, density, 'left')
                : {}),
          }}
        >
          {child}
        </span>
      ))}
      {more ? (
        <span
          data-avatar-stack-more=""
          className={`relative inline-flex ${visible.length > 0 ? gap : ''}`}
          style={{ zIndex: visible.length + 1 }}
        >
          {more}
        </span>
      ) : null}
      {withMore && !more && (
        <span
          role="img"
          aria-label={`${formatCount(hidden)} more`}
          data-avatar-stack-more=""
          className={`relative inline-flex ${visible.length > 0 ? gap : ''}`}
          style={{ zIndex: visible.length + 1 }}
        >
          <Avatar
            size={size}
            type={AVATAR_STACK_MORE.type}
            colour={AVATAR_STACK_MORE.colour}
            circular={AVATAR_STACK_MORE.circular}
            aria-hidden="true"
          />
        </span>
      )}
    </span>
  )
}

export { AvatarStack }
export type { AvatarStackProps, StackDensity }
