// Every 32/24 list row state in Figma (list-item.figma.ts), each the real component.
import { IconButton } from '@/components/ui/button'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import {
  ListItemButton,
  ListItemCheckMark,
  ListItemCustomIllustration,
  ListItemDefault,
  ListItemMultiSelect,
  ListItemProd,
  ListItemRadioSelection,
  ListItemSelected,
  ListItemToggle,
  ListItemWithIcon,
} from '@/components/ui/list'

import { StateTable } from './state-table'

import type { ListItemSize } from '@/components/ui/list/list-item.figma'

const SIZES: ListItemSize[] = [32, 24]
const icon = (size: ListItemSize, name = 'user') => (
  <MaskIcon src={`/dashboard/icons/${name}-outline.svg`} size={size === 32 ? 14 : 13} />
)
const search = (variant: 'light' | 'light-w-hover', label: string) => (
  <IconButton
    variant={variant}
    size="sm"
    aria-label={label}
    icon={<MaskIcon src="/dashboard/icons/magnifying-glass-outline.svg" size={14} />}
  />
)

function Cell({ children }: { children: React.ReactNode }) {
  return (
    <ul role="listbox" aria-label="Example" className="flex w-[200px] flex-col py-[4px]">
      {children}
    </ul>
  )
}

function ListItemStates() {
  const rows = [
    ...(['rest', 'hover', 'disabled'] as const).map((state, i) => ({
      label: `Default · ${state}`,
      divider: i === 0 ? false : undefined,
      cells: SIZES.map((size) => (
        <Cell key={size}>
          <ListItemDefault size={size} state={state} mainText="List item" icon={icon(size)} />
          <ListItemDefault
            size={size}
            state={state}
            mainText="Delete"
            icon={icon(size, 'trash')}
            danger
          />
        </Cell>
      )),
    })),
    ...(['rest', 'hover', 'disabled'] as const).map((state, i) => ({
      label: `With icon · ${state}`,
      divider: i === 0,
      cells: SIZES.map((size) => (
        <Cell key={size}>
          <ListItemWithIcon size={size} state={state} mainText="List item" icon={icon(size)} />
        </Cell>
      )),
    })),
    ...(['rest', 'hover'] as const).map((state, i) => ({
      label: `Selected · ${state}`,
      divider: i === 0,
      cells: SIZES.map((size) => (
        <Cell key={size}>
          <ListItemSelected
            size={size}
            state={state}
            mainText="List item"
            icon={icon(size)}
            selected
          />
          <ListItemSelected size={size} state={state} type="tag" tagLabel="Tag" selected />
        </Cell>
      )),
    })),
    ...(['rest', 'hover'] as const).map((state, i) => ({
      label: `Multi-select · ${state}`,
      divider: i === 0,
      cells: SIZES.map((size) => (
        <Cell key={size}>
          <ListItemMultiSelect
            size={size}
            state={state}
            mainText="List item"
            icon={icon(size)}
            selected
          />
          <ListItemMultiSelect size={size} state={state} type="tag" tagLabel="Tag" />
        </Cell>
      )),
    })),
    ...(['rest', 'hover'] as const).map((state, i) => ({
      label: `Button · ${state}`,
      divider: i === 0,
      cells: SIZES.map((size) => (
        <Cell key={size}>
          <ListItemButton
            size={size}
            state={state}
            mainText="List item"
            icon={icon(size)}
            trailingButton={search('light', 'Search')}
          />
          <ListItemButton
            size={size}
            state={state}
            button="three"
            mainText="List item"
            icon={icon(size)}
            trailingButton={search('light-w-hover', 'Search one')}
            trailingButton2={search('light-w-hover', 'Search two')}
            trailingButton3={search('light-w-hover', 'Search three')}
          />
        </Cell>
      )),
    })),
    ...(['right', 'left'] as const).map((position, i) => ({
      label: `Toggle ${position} · padded, flush`,
      divider: i === 0,
      cells: SIZES.map((size) => (
        <div key={size} className="flex w-[214px] flex-col py-[4px]">
          <ListItemToggle
            size={size}
            togglePosition={position}
            mainText="List item"
            subText="Sub text"
            icon={icon(size)}
            checked
          />
          <ListItemToggle
            size={size}
            togglePosition={position}
            padded={false}
            mainText="List item"
            subText="Sub text"
            icon={icon(size)}
            checked
          />
        </div>
      )),
    })),
  ]
  const radioRows = (['rest', 'hover', 'selected', 'disabled'] as const).map((state, i) => ({
    label: state,
    divider: i > 0 ? undefined : false,
    cells: (['inline', 'top'] as const).map((layout) => (
      <div key={layout} className="w-[188px] py-[4px]">
        <ListItemRadioSelection
          layout={layout}
          label="Suggested Address"
          value="Address"
          state={state === 'hover' ? 'hover' : 'rest'}
          selected={state === 'selected'}
          disabled={state === 'disabled'}
        />
      </div>
    )),
  }))
  return (
    <>
      <StateTable
        columns={['32px', '24px']}
        rows={rows}
        caption="Every row type at both heights, pinned to each Figma state. Danger, tags and button counts sit in the same cells."
      />
      <StateTable
        columns={['Inline', 'Top']}
        rows={radioRows}
        caption="Radio selection, both Figma types."
      />
      <StateTable
        columns={['Prod']}
        rows={(['rest', 'hover', 'disabled'] as const).map((state, i) => ({
          label: state,
          divider: i > 0 ? undefined : false,
          cells: [
            <ul key="p" role="listbox" aria-label="Example" className="w-[252px]">
              <ListItemProd state={state} number={1} />
            </ul>,
          ],
        }))}
        caption="Prod: Rest, Hover and Disabled."
      />
      <StateTable
        columns={['Prod', 'Radio selection, Inline', 'Radio selection, Top']}
        rows={(['rest', 'hover', 'disabled'] as const).map((state, i) => ({
          label: state,
          divider: i > 0 ? undefined : false,
          cells: [
            <ul key="p" role="listbox" aria-label="Example" className="w-[252px]">
              <ListItemProd
                state={state}
                number={1}
                title="12 Allen Avenue"
                subText="Ikeja, Lagos"
                showCheckMark
              />
            </ul>,
            ...(['inline', 'top'] as const).map((layout) => (
              <div key={layout} className="w-[188px] py-[4px]">
                <ListItemRadioSelection
                  layout={layout}
                  label="Suggested Address"
                  value="Address"
                  state={state === 'hover' ? 'hover' : 'rest'}
                  disabled={state === 'disabled'}
                  labelIcon={<ListItemCheckMark />}
                />
              </div>
            )),
          ],
        }))}
        caption="Show check mark: Figma's check-circle in text/success, the same in every state and both themes."
      />
      <StateTable
        columns={['Custom illustration']}
        rows={(
          [
            ['rest', false],
            ['hover', false],
            ['rest', true],
            ['hover', true],
          ] as const
        ).map(([state, selected], i) => ({
          label: selected ? `selected · ${state}` : state,
          divider: i > 0 ? undefined : false,
          cells: [
            <ul key="c" role="listbox" aria-label="Example" className="w-[340px]">
              <ListItemCustomIllustration
                state={state}
                selected={selected}
                title="Create with AI"
                subText="AI drafts the job post."
              />
            </ul>,
          ],
        }))}
        caption="Custom illustration: rest and hover, selected and not. State changes are instant."
      />
    </>
  )
}

export { ListItemStates }
