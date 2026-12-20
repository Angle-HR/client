'use client'

// Every SegmentedControl-items state and every SegmentedControl variant in
// Figma (segmented-control.figma.ts), each the real component.
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'
import {
  SEGMENTED_ITEM_FIGMA_NAMES,
  SEGMENTED_ITEM_STATES,
  type SegmentedItemFigmaState,
} from '@/components/ui/segmented-control/segmented-control.figma'

import { StateTable } from './state-table'

const STATES = Object.keys(SEGMENTED_ITEM_STATES) as SegmentedItemFigmaState[]

function ItemCell({ state, count }: { state: SegmentedItemFigmaState; count?: number }) {
  return (
    // On the track, as in the control, so the selected option's white shows.
    <div
      role="radiogroup"
      aria-label={`${SEGMENTED_ITEM_FIGMA_NAMES[state]} example`}
      className="inline-flex rounded-sm-5 bg-bg-transparent-light p-[2px]"
    >
      <SegmentedControlItem
        label="Text"
        count={count}
        selected={state === 'selected' || state === 'selectedHover'}
        state={state === 'hover' || state === 'selectedHover' ? 'hover' : undefined}
        tabIndex={-1}
      />
    </div>
  )
}

function SegmentedItemStates() {
  return (
    <StateTable
      columns={STATES.map((state) => SEGMENTED_ITEM_FIGMA_NAMES[state])}
      rows={[
        {
          label: 'Text',
          cells: STATES.map((state) => <ItemCell key={state} state={state} />),
        },
        {
          label: 'With counter',
          cells: STATES.map((state) => <ItemCell key={state} state={state} count={0} />),
        },
      ]}
      caption={
        <>
          Hover is pinned with <code>state=&quot;hover&quot;</code>. Each option sits on the track
          so the selected one&apos;s white shows.
        </>
      }
    />
  )
}

const THREE = [
  { key: '1', label: 'Text' },
  { key: '2', label: 'Text' },
  { key: '3', label: 'Text' },
] as const

function Variant({
  count,
  selected,
  dividers,
  toggle,
}: {
  count: 2 | 3
  selected: string
  dividers: boolean
  toggle: boolean
}) {
  return (
    <SegmentedControl
      aria-label={`${count} options, option ${selected} selected${dividers ? ', with dividers' : ''}${count === 2 && !toggle ? ', not a toggle' : ''}`}
      options={THREE.slice(0, count)}
      value={selected}
      onValueChange={() => {}}
      dividers={dividers}
      toggle={toggle}
    />
  )
}

function SegmentedControlVariants() {
  // Figma's Toggle On is Yes or No for 2 options; 3 options only come as No.
  const groups = [
    { count: 2, toggle: true },
    { count: 2, toggle: false },
    { count: 3, toggle: false },
  ] as const
  const rows = groups.flatMap(({ count, toggle }, g) =>
    [false, true].map((dividers) => ({
      label: `${count} options${count === 2 ? (toggle ? ', toggle' : ', not a toggle') : ''}${dividers ? ', dividers' : ''}`,
      divider: g > 0 && !dividers,
      cells: ['1', '2', '3'].map((selected) =>
        Number(selected) <= count ? (
          <Variant
            key={selected}
            count={count}
            selected={selected}
            dividers={dividers}
            toggle={toggle}
          />
        ) : (
          <span key={selected} className="body-s-regular text-text-tertiary">
            –
          </span>
        ),
      ),
    })),
  )
  return (
    <StateTable
      columns={['1 selected', '2 selected', '3 selected']}
      rows={rows}
      caption={
        <>
          Figma&apos;s fourteen variants: &quot;Number of control&quot;, &quot;Toggle On&quot; (two
          options only), &quot;With Divider ?&quot; and &quot;State&quot;, the selected option.
          Hover any option to see its hover look.
        </>
      }
    />
  )
}

export { SegmentedControlVariants, SegmentedItemStates }
