'use client'

import { forwardRef, type MouseEventHandler, type ReactNode } from 'react'

import { MaskIcon } from '../icons/mask-icon'
import { showFullTextIfTruncated } from '../shared/overflow-title'
import { Tag, type TagColor } from '../tags/tag'

import { LIST_ITEM_CUSTOM_ILLUSTRATION } from './list-item.figma'

type ListItemCustomIllustrationState = 'rest' | 'hover'

interface ListItemCustomIllustrationProps {
  /** Figma "✏️ Title" (Body/L Semibold, text/primary). */
  title: string
  /** Figma "✏️ Sub-Text" (Body/S Regular, text/secondary). */
  subText?: string
  /** Figma "List-icon" slot. Defaults to Figma's sparkles tile. */
  illustration?: ReactNode
  /** Figma "Show tag". */
  showTag?: boolean
  tagLabel?: string
  /** Figma's tag is orange, xSmall, medium weight. */
  tagColor?: TagColor
  /** Figma "Selected". */
  selected?: boolean
  /** Pins a Figma state (for docs and tests). */
  state?: ListItemCustomIllustrationState
  onClick?: MouseEventHandler<HTMLLIElement>
  className?: string
}

/** Figma's default slot content: a 47×36 tile, 0.39px text/light stroke, 16px sparkles. */
function DefaultIllustration() {
  return (
    <span
      data-list-item-illustration
      className="flex h-[36px] w-[47.2px] items-center justify-center rounded-[10.06px] text-text-secondary shadow-[inset_0_0_0_0.387px_var(--color-text-light)]"
    >
      <MaskIcon src="/dashboard/icons/sparkles-solid.svg" size={16} />
    </span>
  )
}

// Figma: 🖱️ List Item/ Custom illustration (9005:497914). Its 1px stroke
// counts in the layout (16px padding + 1px), so the row is 70px, not 68.
// Every state change is instant in Figma, so there's no transition.
// Bg and border per Figma variant: [selected][state].
const LOOK: Record<'no' | 'yes', Record<ListItemCustomIllustrationState | 'live', string>> = {
  no: {
    rest: 'border-transparent bg-bg-transparent-lighter',
    hover: 'border-transparent bg-bg-transparent-light',
    live: 'border-transparent bg-bg-transparent-lighter hover:bg-bg-transparent-light',
  },
  yes: {
    rest: 'border-border-blue-accent bg-bg-secondary',
    hover: 'border-border-blue-accent bg-bg-transparent-blue-accent-light',
    live: 'border-border-blue-accent bg-bg-secondary hover:bg-bg-transparent-blue-accent-light',
  },
}

const ListItemCustomIllustration = forwardRef<HTMLLIElement, ListItemCustomIllustrationProps>(
  function ListItemCustomIllustration(
    {
      title,
      subText,
      illustration,
      showTag = true,
      tagLabel = 'Coming soon',
      tagColor = LIST_ITEM_CUSTOM_ILLUSTRATION.tag.color,
      selected = false,
      state,
      onClick,
      className = '',
    },
    ref,
  ) {
    const key = selected ? 'yes' : 'no'
    const classes = [
      'group/list-item flex w-full cursor-pointer items-center gap-[14px] rounded-xl-20 border p-[16px]',
      LOOK[key][state ?? 'live'],
      className,
    ].join(' ')

    return (
      <li ref={ref} role="option" aria-selected={selected} onClick={onClick} className={classes}>
        <span className="inline-flex shrink-0">{illustration ?? <DefaultIllustration />}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-[12px]">
          <span className="flex h-[14px] min-w-0 items-center gap-[10px]">
            <span
              className="text-body-l text-trim-cap truncate-cap font-semibold text-text-primary"
              onPointerEnter={showFullTextIfTruncated}
            >
              {title}
            </span>
            {showTag && tagLabel && (
              <Tag
                label={tagLabel}
                color={tagColor}
                size={LIST_ITEM_CUSTOM_ILLUSTRATION.tag.size}
                weight={LIST_ITEM_CUSTOM_ILLUSTRATION.tag.weight}
              />
            )}
          </span>
          {subText && (
            <span className="text-body-s text-trim-cap font-regular text-text-secondary">
              {subText}
            </span>
          )}
        </span>
      </li>
    )
  },
)

export { ListItemCustomIllustration }
export type { ListItemCustomIllustrationProps, ListItemCustomIllustrationState }
