'use client'

// Every Floating Input part's variants in Figma (floating-input.figma.ts),
// each the real component pinned to that variant.
import { IconButton } from '@/components/ui/button/icon-button'
import {
  FloatingHeader,
  FloatingInputSearch,
  FloatingSubHeader,
} from '@/components/ui/floating-input'
import {
  FLOATING_SEARCH_FIGMA_NAMES,
  type FloatingSearchSize,
  type FloatingSearchState,
} from '@/components/ui/floating-input/floating-input.figma'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { Tag } from '@/components/ui/tags/tag'

import { StateTable } from './state-table'

const STATES = Object.keys(FLOATING_SEARCH_FIGMA_NAMES) as FloatingSearchState[]

const COMBOS = [
  { label: 'Default', button: false, hoverBorder: false },
  { label: 'With button', button: true, hoverBorder: false },
  { label: 'Hover border', button: false, hoverBorder: true },
  { label: 'Hover border, button', button: true, hoverBorder: true },
] as const

/** Figma's placeholder button: a tertiary 24px IconButton with a solid magnifying glass. */
function PlaceholderButton() {
  return (
    <IconButton
      variant="tertiary"
      size="sm"
      aria-label="Search"
      tabIndex={-1}
      icon={<MaskIcon src="/dashboard/icons/magnifying-glass-solid.svg" size={14} />}
    />
  )
}

const CHIPS = (
  <>
    <Tag label="Tag" color="green" size="xs" />
    <Tag label="Tag" color="green" size="xs" />
    <Tag label="Tag" color="green" size="xs" />
  </>
)

function SearchCell({
  size,
  state,
  button,
  hoverBorder,
}: {
  size: FloatingSearchSize
  state: FloatingSearchState
  button: boolean
  hoverBorder: boolean
}) {
  // Figma's Filled, Error and Focus show "Search…" as typed text.
  const typed = state === 'filled' || state === 'error' || state === 'focus'
  return (
    // On bg/light, as inside the panel, at Figma's 156px.
    <div className="w-[156px] bg-bg-light">
      <FloatingInputSearch
        aria-label={`${FLOATING_SEARCH_FIGMA_NAMES[state]} example`}
        size={size}
        state={state}
        hoverBorder={hoverBorder}
        defaultValue={typed ? 'Search…' : undefined}
        chips={state === 'filledChip' ? CHIPS : undefined}
        button={button ? <PlaceholderButton /> : undefined}
      />
    </div>
  )
}

function FloatingSearchStates({ size }: { size: FloatingSearchSize }) {
  return (
    <StateTable
      columns={COMBOS.map((combo) => combo.label)}
      rows={STATES.map((state) => ({
        label: FLOATING_SEARCH_FIGMA_NAMES[state],
        cells: COMBOS.map((combo) => (
          <SearchCell
            key={combo.label}
            size={size}
            state={state}
            button={combo.button}
            hoverBorder={combo.hoverBorder}
          />
        )),
      }))}
      caption={
        <>
          Figma&apos;s {size === 'medium' ? 'Medium' : 'Small'} variants, each pinned with{' '}
          <code>state</code>, which also draws Figma&apos;s blinking caret and, for Focus, the
          selected text.
        </>
      }
    />
  )
}

function FloatingSubHeaderVariants() {
  const rows = (['small', 'medium'] as const).flatMap((size) =>
    [false, true].map((icon) => ({
      label: `${size === 'small' ? 'Small' : 'Medium'}${icon ? ', icon' : ''}`,
      cells: [false, true].map((underline) => (
        <div key={String(underline)} className="w-[244px] bg-bg-light">
          <FloatingSubHeader size={size} icon={icon} underline={underline}>
            Menu section Title
          </FloatingSubHeader>
        </div>
      )),
    })),
  )
  return (
    <StateTable
      columns={['Default', 'Underline']}
      rows={rows}
      caption="Figma's eight Sub-Header variants: With Icon, Underline and Size."
    />
  )
}

function FloatingHeaderVariants() {
  const rows = (['none', 'back', 'close'] as const).map((navigation) => ({
    label: navigation === 'none' ? 'None' : navigation === 'back' ? 'Back' : 'Close',
    cells: (['large', 'small'] as const).map((size) => (
      <div key={size} className="w-[191px] bg-bg-light">
        <FloatingHeader title="Menu section Title" size={size} navigation={navigation} />
      </div>
    )),
  }))
  return (
    <StateTable
      columns={['Large', 'Small']}
      rows={rows}
      caption="Figma's six Header variants: Navigation and Size, at Figma's 191px."
    />
  )
}

export { FloatingHeaderVariants, FloatingSearchStates, FloatingSubHeaderVariants }
