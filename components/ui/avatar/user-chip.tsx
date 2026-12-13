'use client'

import type { MouseEventHandler, ReactNode } from 'react'

type UserChipOrder = 'vertical' | 'horizontal'
type UserChipState = 'rest' | 'hover'

interface UserChipProps {
  /** The person's name. Figma's "✏️ Title". */
  name: string
  /** A line about them, like their team. Figma's "✏️ Sub-Text". */
  subText?: string
  /** The 24px avatar, e.g. `<Avatar size={24} circular type="image-border" … />`. */
  avatar: ReactNode
  /** Figma's Order: the sub-text under the name, or beside it. */
  order?: UserChipOrder
  /** Pins Figma's Hover look, for docs and previews. */
  state?: UserChipState
  /** Makes the chip a button, with Figma's Hover on the pointer. */
  onClick?: MouseEventHandler<HTMLButtonElement>
  className?: string
}

// All values from user-chip.figma.ts. Text is trimmed to its capitals, as in
// Figma, so the stacked lines sit 6px apart inside the 24px row.
const TITLE = 'text-body-s font-medium text-trim-cap truncate-cap'
const SUB = 'text-caption-s text-trim-cap truncate-cap'

const COLOURS: Record<UserChipState, { title: string; sub: string }> = {
  rest: { title: 'text-text-secondary', sub: 'text-text-tertiary' },
  hover: { title: 'text-text-primary', sub: 'text-text-secondary' },
}
// Figma changes state instantly, so there's no transition.
const HOVER = {
  title: 'group-hover/user-chip:text-text-primary',
  sub: 'group-hover/user-chip:text-text-secondary',
}

/** A person: their avatar with their name and a line about them. Figma: UserChip (9099:471819). */
function UserChip({
  name,
  subText,
  avatar,
  order = 'vertical',
  state = 'rest',
  onClick,
  className = '',
}: UserChipProps): ReactNode {
  const colours = COLOURS[state]
  const interactive = Boolean(onClick)
  const title = `${TITLE} ${colours.title} ${interactive ? HOVER.title : ''}`
  const sub = `${SUB} ${colours.sub} ${interactive ? HOVER.sub : ''}`
  const content = (
    <>
      <span className="inline-flex shrink-0">{avatar}</span>
      {order === 'vertical' ? (
        <span className="flex min-w-0 flex-col items-start gap-[6px]">
          <span className={`max-w-full ${title}`}>{name}</span>
          {subText ? <span className={`max-w-full ${sub}`}>{subText}</span> : null}
        </span>
      ) : (
        <span className="flex min-w-0 items-baseline gap-[3px]">
          <span className={`min-w-0 ${title}`}>{name}</span>
          {subText ? <span className={`min-w-0 shrink-[2] ${sub}`}>{subText}</span> : null}
        </span>
      )}
    </>
  )
  const root = `group/user-chip flex h-[24px] max-w-full min-w-0 items-center gap-[8px] text-left ${className}`

  return interactive ? (
    <button type="button" onClick={onClick} className={`cursor-pointer ${root}`}>
      {content}
    </button>
  ) : (
    <span className={root}>{content}</span>
  )
}

export { UserChip }
export type { UserChipOrder, UserChipProps, UserChipState }
