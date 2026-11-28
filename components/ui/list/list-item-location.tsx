'use client'

import { ListItemRadioSelection } from './list-item-radio-selection'

// Figma has one set for this row, 🖱️ List Item/ Radio selection 🔘
// (2906:32286). ListItemLocation keeps its older prop names and draws
// through ListItemRadioSelection (Type=Inline).
type ListItemLocationState = 'rest' | 'hover' | 'selected' | 'selected-hover' | 'disabled'

interface ListItemLocationProps {
  title?: string
  address: string
  showTitle?: boolean
  showSubtext?: boolean
  /** A green check after the title when selected. Not in Figma. */
  showCheckMark?: boolean
  state?: ListItemLocationState
  disabled?: boolean
  onClick?: () => void
  className?: string
}

function CheckCircleIcon() {
  return (
    <svg
      className="h-[12px] w-[12px] shrink-0 text-text-success"
      viewBox="0 0 12 12"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M6 1a5 5 0 100 10A5 5 0 006 1zm2.354 3.854l-3 3a.5.5 0 01-.708 0l-1.5-1.5a.5.5 0 11.708-.708L5 6.793l2.646-2.647a.5.5 0 01.708.708z" />
    </svg>
  )
}

function ListItemLocation({
  title = 'Suggested Address:',
  address,
  showTitle = true,
  showSubtext = true,
  showCheckMark = false,
  state = 'rest',
  disabled = false,
  onClick,
  className = '',
}: ListItemLocationProps) {
  const resolved = disabled ? 'disabled' : state
  const selected = resolved === 'selected' || resolved === 'selected-hover'
  const hovered = resolved === 'hover' || resolved === 'selected-hover'

  return (
    <ListItemRadioSelection
      label={showTitle ? title : undefined}
      value={showSubtext ? address : ''}
      selected={selected}
      disabled={resolved === 'disabled'}
      state={hovered ? 'hover' : 'rest'}
      labelIcon={showCheckMark && selected ? <CheckCircleIcon /> : undefined}
      onSelect={() => onClick?.()}
      className={className}
    />
  )
}

export { ListItemLocation }
export type { ListItemLocationProps, ListItemLocationState }
