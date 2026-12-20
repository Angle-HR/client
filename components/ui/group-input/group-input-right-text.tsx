'use client'

import { useGroupInput } from './group-input-context'
import { HELPER_TEXT, PANEL_BASE, RIGHT_PANEL } from './group-input-panel'

import type { GroupInputSize } from './group-input.figma'

type GroupInputRightTextSize = GroupInputSize

interface GroupInputRightTextProps {
  /** Fixed text after the field, e.g. `yourdomain.com`. */
  text: string
  /** Inside a GroupInput, defaults to the group's size. */
  size?: GroupInputRightTextSize
  className?: string
}

/** Fixed text after the field. Figma: .Subcomponents/Group-input/Right/Text-helpers. */
function GroupInputRightText({ text, size: sizeProp, className = '' }: GroupInputRightTextProps) {
  const group = useGroupInput()
  const size = sizeProp ?? group?.size ?? 'md'
  return (
    // Not in Figma: at most half the group, so the field keeps room to type;
    // longer text ends in "…".
    <div
      className={`${PANEL_BASE} max-w-[50%] ${RIGHT_PANEL[size]} ${HELPER_TEXT[size]} ${className}`}
    >
      <span className="truncate-cap">{text}</span>
    </div>
  )
}

export { GroupInputRightText }
export type { GroupInputRightTextProps, GroupInputRightTextSize }
