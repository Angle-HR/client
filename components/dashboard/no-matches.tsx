import { DashboardIcon } from '@/components/dashboard/nav-config'
import { FunnelArt } from '@/components/jobs/job-art'

interface ListMessageProps {
  title: string
  detail?: string
  action?: { label: string; icon?: string; onClick: () => void }
}

/**
 * A message in place of a list, centred in the space the list would fill (the
 * parent is a flex column): Figma's block for no matching jobs (8440:566638).
 */
function ListMessage({ title, detail, action }: ListMessageProps): React.ReactElement {
  return (
    // The design sets the block 14px above the centre of the list area, and
    // trims each line to its 9px cap height.
    <div className="flex flex-1 flex-col items-center justify-center gap-[20px] pb-[28px] text-center">
      <span className="flex size-[50px] items-center justify-center">
        <FunnelArt />
      </span>
      <div className="flex flex-col gap-[14px]">
        <p className="flex h-[9px] items-center justify-center text-body-s leading-none font-semibold whitespace-nowrap text-text-secondary">
          {title}
        </p>
        {detail === undefined ? null : (
          <p className="flex h-[9px] items-center justify-center text-body-s leading-none whitespace-nowrap text-text-tertiary">
            {detail}
          </p>
        )}
      </div>
      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          className="flex h-[24px] items-center gap-[4px] rounded-sm-7 px-[8px] text-body-s leading-19_5 font-medium text-text-tertiary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
        >
          {action.icon ? <DashboardIcon name={action.icon} size={14} /> : null}
          {action.label}
        </button>
      ) : null}
    </div>
  )
}

interface NoMatchesProps {
  /** What the list holds, in the singular: "job", "candidate". */
  noun: string
  /** How many the search and filters hide. Left out while it isn't known. */
  hidden?: number
  /** Clears the filters and the search. */
  onClear: () => void
}

/**
 * Shown in place of a list when its search or filters hide everything. Figma draws
 * it for jobs (8440:566638); candidates use the same one (the user's call, 22 Dec).
 */
function NoMatches({ noun, hidden, onClear }: NoMatchesProps): React.ReactElement {
  return (
    <ListMessage
      title={`No ${noun} matching the filters set`}
      detail={
        hidden === undefined
          ? undefined
          : `${hidden} ${hidden === 1 ? noun : `${noun}s`} hidden by filters`
      }
      action={{ label: 'Clear Filters', icon: 'x-mark-solid', onClick: onClear }}
    />
  )
}

export { ListMessage, NoMatches }
export type { ListMessageProps, NoMatchesProps }
