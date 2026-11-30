'use client'

// Every Filter-selection, Filter-logic and Sort-selection variant in Figma,
// and both chips (filter.figma.ts), each the real component pinned to its
// state.
import { Fragment, type ReactNode } from 'react'

import { Avatar, AvatarStack } from '@/components/ui/avatar'
import {
  FilterLogic,
  FilterSelection,
  FilteringItem,
  SortItem,
  SortSelection,
} from '@/components/ui/filter'
import { MaskIcon } from '@/components/ui/icons/mask-icon'

import { StateTable } from './state-table'

import type { FilterSegmentState } from '@/components/ui/filter/filter.figma'

const STATES: FilterSegmentState[] = ['rest', 'hover', 'open']
const COLUMNS = ['Rest', 'Hover', '▼ Open']

const NotInFigma = () => (
  <span className="body-xs-regular text-text-tertiary" title="Not in Figma">
    –
  </span>
)

const alice = (
  <Avatar size={14} type="image-border" circular src="/dashboard/avatars/alice.png" alt="" />
)
const stack = (
  <AvatarStack size={14} maxVisible={2}>
    {['alice', 'dylan', 'samantha'].map((name) => (
      <Fragment key={name}>
        <Avatar
          size={14}
          type="image-border"
          circular
          src={`/dashboard/avatars/${name}.png`}
          alt=""
        />
      </Fragment>
    ))}
  </AvatarStack>
)
const playCircle = <MaskIcon src="/dashboard/icons/play-circle-solid.svg" size={14} />

/** A row of a segment in Rest, Hover and Open, or a dash where Figma has none. */
function row(
  label: string,
  has: FilterSegmentState[],
  cell: (state: FilterSegmentState) => ReactNode,
) {
  return {
    label,
    cells: STATES.map((state) =>
      has.includes(state) ? (
        <Fragment key={state}>{cell(state)}</Fragment>
      ) : (
        <NotInFigma key={state} />
      ),
    ),
  }
}

function FilterSelectionStates() {
  return (
    <StateTable
      columns={COLUMNS}
      rows={[
        row('Avatar', STATES, (state) => (
          <FilterSelection kind="avatar" visual={alice} state={state} tabIndex={-1}>
            Alice
          </FilterSelection>
        )),
        row('Multiple Avatar', STATES, (state) => (
          <FilterSelection kind="avatar" visual={stack} state={state} tabIndex={-1}>
            Alice
          </FilterSelection>
        )),
        row('Icon', STATES, (state) => (
          <FilterSelection kind="icon" visual={playCircle} state={state} tabIndex={-1}>
            Alice
          </FilterSelection>
        )),
        row('Icon, Hoverable = No', ['rest'], () => (
          <FilterSelection kind="icon" visual={playCircle} hoverable={false}>
            Alice
          </FilterSelection>
        )),
        row('Loading', STATES, (state) => (
          <FilterSelection kind="loading" state={state} aria-label="Loading" tabIndex={-1} />
        )),
        row('Loading, Hoverable = No', ['rest'], () => (
          <FilterSelection kind="loading" hoverable={false} />
        )),
        row('Close', ['rest', 'hover'], (state) => (
          <FilterSelection kind="close" state={state} aria-label="Remove filter" tabIndex={-1} />
        )),
      ]}
      caption={
        <>
          Hover and Open are pinned with <code>state</code>; both are bg/transparent/light. In
          Figma, Open also shows the menu, 3px under the part.
        </>
      }
    />
  )
}

function FilterLogicAndSortStates() {
  return (
    <StateTable
      columns={COLUMNS}
      rows={[
        row('Filter-logic', STATES, (state) => <FilterLogic state={state} tabIndex={-1} />),
        row('Sort, Ascending', STATES, (state) => (
          <SortSelection order="ascending" state={state} tabIndex={-1}>
            Total Applicant
          </SortSelection>
        )),
        row('Sort, Descending', STATES, (state) => (
          <SortSelection order="descending" state={state} tabIndex={-1}>
            Total Applicant
          </SortSelection>
        )),
        row('Sort, Loading', ['rest', 'hover'], (state) => (
          <SortSelection kind="loading" state={state} aria-label="Loading" tabIndex={-1} />
        )),
        row('Sort, Close', ['rest', 'hover'], (state) => (
          <SortSelection kind="close" state={state} aria-label="Remove sort" tabIndex={-1} />
        )),
      ]}
    />
  )
}

function ChipStates() {
  const segments = (
    <>
      <FilterSelection kind="icon" hoverable={false} visual={playCircle}>
        Alice
      </FilterSelection>
      <FilterLogic tabIndex={-1} />
      <FilterSelection kind="avatar" visual={alice} tabIndex={-1}>
        Alice
      </FilterSelection>
    </>
  )
  return (
    <StateTable
      columns={['Chip']}
      rows={[
        {
          label: 'Filtering-item, Removable = Yes',
          cells: [
            <FilteringItem key="yes" aria-label="Example filter" onRemove={() => {}}>
              {segments}
            </FilteringItem>,
          ],
        },
        {
          label: 'Filtering-item, Removable = No',
          cells: [
            <FilteringItem key="no" aria-label="Example filter">
              {segments}
            </FilteringItem>,
          ],
        },
        {
          label: 'Sort-item',
          cells: [
            <SortItem key="sort" aria-label="Example sort" onRemove={() => {}}>
              <SortSelection order="ascending" tabIndex={-1}>
                Total Applicant
              </SortSelection>
            </SortItem>,
          ],
        },
      ]}
    />
  )
}

export { ChipStates, FilterLogicAndSortStates, FilterSelectionStates }
