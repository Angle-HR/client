import { Avatar } from '../avatar/avatar'
import { MaskIcon } from '../icons/mask-icon'

interface CompanySelectorItemProps {
  name: string
  avatarUrl?: string
  /** Rail mode: avatar only, since the name has nowhere to go on the 49px rail. */
  hideName?: boolean
  className?: string
}

function CompanySelectorItem({
  name,
  avatarUrl,
  hideName = false,
  className = '',
}: CompanySelectorItemProps) {
  return (
    <span className={`inline-flex min-w-0 items-center ${className}`}>
      {/* Figma's square avatar with 4px corners (4048:67434); the Avatar's
          default is round. */}
      <Avatar
        size={14}
        circular={false}
        type={avatarUrl ? 'image-border' : 'initials'}
        src={avatarUrl}
        text={name[0]}
        aria-hidden
      />
      {/* Figma's 8px gap is this margin, so it can fold away with the name.
          Not in Figma: on the rail the name and chevron fold to nothing (200ms,
          strong ease-out, with the sidebar) and fade out over 100ms, like the
          item labels, rather than vanishing; opening, they fade back in over
          150ms, 50ms in. 120px is the longest they get (108 + 2 + 10),
          and more when the sidebar has been dragged wider. */}
      <span
        aria-hidden={hideName || undefined}
        className={`flex min-w-0 overflow-hidden transition-[max-width,margin-left] duration-200 ease-out-strong motion-reduce:transition-none ${
          hideName ? 'ml-0 max-w-0' : 'ml-[8px] max-w-[calc(var(--sidebar-open,220px)-100px)]'
        }`}
      >
        <span
          className={`inline-flex items-center gap-[2px] transition-opacity ease-out-strong ${
            hideName
              ? 'shrink-0 opacity-0 duration-100'
              : 'min-w-0 opacity-100 delay-50 duration-150'
          }`}
        >
          {/* 108px is the room Figma's 204px selector leaves beside its 34px toggle. */}
          <span className="max-w-[calc(var(--sidebar-open,220px)-112px)] truncate text-body-s leading-[19.5px] font-semibold text-text-primary">
            {name}
          </span>
          {/* Figma: the outline chevron-down in text/Secondary. */}
          <MaskIcon
            src="/dashboard/icons/chevron-down-outline.svg"
            size={10}
            className="text-text-secondary"
          />
        </span>
      </span>
    </span>
  )
}

export { CompanySelectorItem }
export type { CompanySelectorItemProps }
