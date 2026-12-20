'use client'

import { useGroupInput } from './group-input-context'
import { HELPER_TEXT, LEFT_PANEL, PANEL_BASE } from './group-input-panel'

import type { GroupInputSize } from './group-input.figma'

type GroupInputLeftTextSize = GroupInputSize

interface GroupInputLeftTextProps {
  /** Fixed text before the field, e.g. `https://`. */
  text: string
  /** Inside a GroupInput, defaults to the group's size. */
  size?: GroupInputLeftTextSize
  className?: string
}

/** Fixed text before the field. Figma: .Subcomponents/Group-input/Left/Text-helpers. */
function GroupInputLeftText({ text, size: sizeProp, className = '' }: GroupInputLeftTextProps) {
  const group = useGroupInput()
  const size = sizeProp ?? group?.size ?? 'md'
  return (
    // Not in Figma: at most half the group, so the field keeps room to type;
    // longer text ends in "…".
    <div
      className={`${PANEL_BASE} max-w-[50%] ${LEFT_PANEL[size]} ${HELPER_TEXT[size]} ${className}`}
    >
      <span className="truncate-cap">{text}</span>
    </div>
  )
}

export { GroupInputLeftText }
export type { GroupInputLeftTextProps, GroupInputLeftTextSize }
