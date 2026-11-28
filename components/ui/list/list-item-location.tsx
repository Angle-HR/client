'use client'

import { ListItemCheckMark } from './list-item-check-mark'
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
  /**
   * Figma "show check mark": a green check-circle after the title. Here it
   * only shows while the row is selected; in Figma the switch is separate
   * from the state.
   */
  showCheckMark?: boolean
  state?: ListItemLocationState
  disabled?: boolean
  onClick?: () => void
  className?: string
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
      labelIcon={showCheckMark && selected ? <ListItemCheckMark /> : undefined}
      onSelect={() => onClick?.()}
      className={className}
    />
  )
}

export { ListItemLocation }
export type { ListItemLocationProps, ListItemLocationState }
