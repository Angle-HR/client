'use client'

import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

import type { LinearSelectionState } from './linear-selection-item.figma'

// All values from linear-selection-item.figma.ts (Figma 4854:36844). Class
// strings are spelled out so Tailwind can see them. The 0.5px strokes are
// inset shadows: browsers round border widths to whole pixels.

/** 34 × 36px, 8px corners, the text centred both ways, clips. */
const BOX =
  'relative inline-flex h-[36px] w-[34px] shrink-0 items-center justify-center overflow-clip rounded-sm-8'

/** Inter/Body/L/Medium, trimmed to cap height, text/primary in every state. */
const TEXT = 'text-trim-cap whitespace-nowrap text-center text-body-l font-medium text-text-primary'

/** Each state's fill, stroke and shadow. */
const LOOK: Record<LinearSelectionState, string> = {
  rest: 'bg-bg-input-placeholder shadow-[inset_0_0_0_0.5px_var(--color-border-input-placeholder)]',
  hover:
    'bg-bg-secondary shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-slots-xsmall)]',
  active:
    'bg-bg-input-focus shadow-[inset_0_0_0_0.5px_var(--color-border-blue-accent),var(--shadow-slots-xsmall)]',
  disabled: 'bg-bg-input-disabled shadow-[inset_0_0_0_0.5px_var(--color-border-input-disabled)]',
}

/** Active/Pressed with live = yes: the stroke at 1px. */
const LIVE =
  'bg-bg-input-focus shadow-[inset_0_0_0_1px_var(--color-border-blue-accent),var(--shadow-slots-xsmall)]'

/** Hover, under the pointer, only while it isn't chosen or disabled. Enters with Ease in. */
const HOVER =
  'hover:bg-bg-secondary hover:shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-slots-xsmall)] hover:ease-figma-in'

/** Figma's Dissolve, 100ms: Ease out back to rest and on to Active/Pressed. */
const MOTION =
  'transition-[background-color,box-shadow] duration-100 ease-figma-out motion-reduce:transition-none'

// Not in Figma: Figma has no focus state. A 1px ring 2px outside the box, in
// the selection controls' focus blue, on keyboard focus only.
const FOCUS =
  'has-[:focus-visible]:outline-solid has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-bg-selection-controls-selected'

interface LinearSelectionItemProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'size' | 'children'
> {
  /** Figma's "✏️ input Text": what the item shows, usually a number. It also names the radio. */
  children: ReactNode
  /**
   * Pins one of Figma's states, to show it (docs, previews). Without it the
   * item is Place-holder, Hover under the pointer, Active/Pressed when
   * `checked`, and Disabled when `disabled`.
   */
  state?: LinearSelectionState
  /** Figma's "live = yes": Active/Pressed with a 1px stroke instead of 0.5px. No design uses it yet. */
  live?: boolean
  /** On the item's box. */
  className?: string
}

/**
 * One answer of a linear scale question: a radio drawn as Figma's Linear
 * selection item. Usually rendered by `LinearScale`.
 */
const LinearSelectionItem = forwardRef<HTMLInputElement, LinearSelectionItemProps>(
  function LinearSelectionItem(
    { children, state, live = false, checked, disabled, className = '', ...props },
    ref,
  ) {
    const shown: LinearSelectionState =
      state ?? (disabled ? 'disabled' : checked ? 'active' : 'rest')
    const pinned = state !== undefined

    return (
      <label
        data-state={shown}
        className={[
          BOX,
          shown === 'active' && live ? LIVE : LOOK[shown],
          !pinned && MOTION,
          !pinned && shown === 'rest' && HOVER,
          !disabled && FOCUS,
          disabled ? 'cursor-not-allowed' : 'cursor-pointer',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <input
          ref={ref}
          type="radio"
          checked={checked}
          disabled={disabled}
          className="sr-only"
          {...props}
        />
        <span className={TEXT}>{children}</span>
      </label>
    )
  },
)

export { LinearSelectionItem }
export type { LinearSelectionItemProps }
