import { MaskIcon } from '../icons/mask-icon'

import type { HTMLAttributes, ReactNode } from 'react'

/**
 * The chevron in its 22px square, text/Tetiary. Disabled fades the square to
 * 30% inside the faded item, as Figma does.
 */
function DropdownGlyph({ disabled = false }: { disabled?: boolean }) {
  return (
    <span
      data-part="glyph"
      className={`flex size-[22px] shrink-0 items-center justify-center text-text-tertiary ${disabled ? 'opacity-30' : ''}`}
    >
      <MaskIcon src="/dashboard/icons/chevron-down-outline.svg" size={12} />
    </span>
  )
}

interface DropdownItemProps extends HTMLAttributes<HTMLSpanElement> {
  /** The option's text. */
  children: ReactNode
  /** Figma's "Disabled": the item at 30%, the chevron at 30% again. */
  disabled?: boolean
}

/**
 * An option of a dropdown question as it's being built: a chevron and the
 * option's text. Figma: Selection Controls/🔽Dropdown item (4815:74513), values
 * in editable-item.figma.ts (DROPDOWN_ITEM).
 */
function DropdownItem({ children, disabled = false, className = '', ...props }: DropdownItemProps) {
  return (
    <span
      {...props}
      aria-disabled={disabled || undefined}
      className={`inline-flex h-[22px] items-center ${disabled ? 'opacity-30' : ''} ${className}`}
    >
      <DropdownGlyph disabled={disabled} />
      <span className="whitespace-nowrap px-[3px] text-trim-cap text-body-s font-regular text-text-primary">
        {children}
      </span>
    </span>
  )
}

export { DropdownGlyph, DropdownItem }
export type { DropdownItemProps }
