import { Skeleton } from '@/components/ui/skeleton'

interface JobsLoadingProps {
  view: 'list' | 'board'
  /** Read out once for the whole region, e.g. "Loading jobs". */
  label: string
  /** How many board columns the loaded view will have. */
  columns?: number
}

/**
 * Not in Figma: what the jobs list and the templates list show while they
 * load, so the page keeps its shape instead of going blank. Built from the
 * Skeleton (Figma's Side-bar/Item loading bar): table rows are 40px with 16px
 * sides, the board's columns 334px with 8px padding, as the loaded views.
 */
function JobsLoading({ view, label, columns = 3 }: JobsLoadingProps) {
  if (view === 'board') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className="min-h-0 flex-1 overflow-hidden px-[8px] pb-[8px]"
      >
        <div className="flex gap-[8px]">
          {Array.from({ length: columns }, (_, column) => (
            <div
              key={column}
              className="flex w-[334px] shrink-0 flex-col gap-[10px] rounded-xs-4 bg-bg-transparent-lighter p-[8px]"
            >
              <div className="flex h-[32px] items-center px-[10px]">
                <Skeleton className="h-[12px] w-[96px]" />
              </div>
              <Skeleton className="h-[159px] w-full" />
            </div>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      {Array.from({ length: 6 }, (_, row) => (
        <div key={row} className="flex h-[40px] shrink-0 items-center px-[16px]">
          <Skeleton className="h-[17px] w-full" />
        </div>
      ))}
    </div>
  )
}

export { JobsLoading }
