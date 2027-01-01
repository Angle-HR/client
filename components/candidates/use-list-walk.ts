import { useEffect } from 'react'

import { isNarrowed, type CandidateListView } from '@/lib/candidates/view'

import type { CandidatePage, CandidateRow } from '@/lib/candidates/api'
import type { ApplicationRef, OpenedProfile } from '@/lib/candidates/links'

interface ListWalk {
  /** Their place in the list, from 1. Null while it isn't known, or when they aren't in it. */
  position: number | null
  /** How many it holds: "227", or "50+" when only the loaded ones can be counted. */
  total: string
  previous?: ApplicationRef
  next?: ApplicationRef
}

interface LoadedList {
  view: CandidateListView
  rows: CandidateRow[]
  first: CandidatePage | undefined
  hasNextPage: boolean
  isFetching: boolean
  isFetchNextPageError: boolean
  fetchNextPage: () => unknown
}

/** How near the end of what's loaded the next page is asked for. */
const LOAD_AHEAD = 5
/** Opened by a reload, their place is looked for among this many people. */
const LOOK_THROUGH = 200

/** The way through the Candidates list from the profile that's open over it. */
function useListWalk(
  { view, rows, first, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage }: LoadedList,
  open: OpenedProfile | null,
): ListWalk {
  const own = rows.findIndex((row) => row.applicationId === open?.applicationId)
  const index = own >= 0 ? own : rows.findIndex((row) => row.applicationId === open?.at)

  const wantsMore =
    open !== null &&
    first !== undefined &&
    (index < 0 ? rows.length < LOOK_THROUGH : index >= rows.length - LOAD_AHEAD)
  useEffect(() => {
    if (wantsMore && hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage()
  }, [wantsMore, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])

  // The tabs' counts leave the search and filters out, so they only fit a list without them.
  const counted = isNarrowed(view) ? undefined : first?.counts?.[view.tab]
  return {
    position: index >= 0 ? index + 1 : null,
    total: hasNextPage ? String(counted ?? `${rows.length}+`) : String(rows.length),
    previous: index > 0 ? rows[index - 1] : undefined,
    next: index >= 0 ? rows[index + 1] : undefined,
  }
}

export { useListWalk }
export type { ListWalk }
