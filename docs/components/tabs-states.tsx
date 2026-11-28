// Every Tab-item state in Figma (tabs.figma.ts), each the real component,
// standing on the bar's 0.5px hairline as it does in a Tabs bar.
import { TabItem } from '@/components/ui/tabs'
import {
  TAB_ITEM_FIGMA_NAMES,
  TAB_ITEM_STATES,
  type TabItemFigmaState,
} from '@/components/ui/tabs/tabs.figma'

import { StateTable } from './state-table'

const STATES = Object.keys(TAB_ITEM_STATES) as TabItemFigmaState[]

function Cell({ state, count }: { state: TabItemFigmaState; count?: number }) {
  return (
    <div
      role="tablist"
      aria-label={`${TAB_ITEM_FIGMA_NAMES[state]} example`}
      className="inline-flex shadow-[inset_0_-0.5px_0_0_var(--color-border-transparent-medium)]"
    >
      <TabItem
        label="Drafts"
        count={count}
        selected={state === 'selected' || state === 'selectedHover'}
        state={state === 'hover' || state === 'selectedHover' ? 'hover' : undefined}
        tabIndex={-1}
      />
    </div>
  )
}

function TabsStates() {
  return (
    <StateTable
      columns={STATES.map((state) => TAB_ITEM_FIGMA_NAMES[state])}
      rows={[
        {
          label: 'With counter',
          cells: STATES.map((state) => <Cell key={state} state={state} count={0} />),
        },
        {
          label: 'Without counter',
          cells: STATES.map((state) => <Cell key={state} state={state} />),
        },
      ]}
      caption={
        <>
          Hover is pinned with <code>state=&quot;hover&quot;</code>. On-hover is Figma&apos;s name
          for a selected tab under the pointer.
        </>
      }
    />
  )
}

export { TabsStates }
