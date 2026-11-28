'use client'

// Every Banner/small variant and every Banner/Large state in Figma
// (banner.figma.ts), each the real component.
import { BannerLarge, BannerSmall } from '@/components/ui/banner'
import {
  BANNER_LARGE_FIGMA_NAMES,
  BANNER_SMALL_FIGMA_NAMES,
  type BannerLargeFigmaState,
  type BannerSmallFigmaState,
} from '@/components/ui/banner/banner.figma'

import { StateTable } from './state-table'

const SMALL = Object.keys(BANNER_SMALL_FIGMA_NAMES) as BannerSmallFigmaState[]
const LARGE = Object.keys(BANNER_LARGE_FIGMA_NAMES) as BannerLargeFigmaState[]
const noop = () => {}

const ROWS = [
  { label: 'Outline', outline: true, withButton: false },
  { label: 'Outline, Undo', outline: true, withButton: true },
  { label: 'No outline', outline: false, withButton: false },
  { label: 'No outline, Undo', outline: false, withButton: true },
]

function BannerSmallStates() {
  return (
    <StateTable
      columns={SMALL.map((state) => BANNER_SMALL_FIGMA_NAMES[state].replace(/^\S+ /, ''))}
      rows={ROWS.map((row) => ({
        label: row.label,
        cells: SMALL.map((state) => (
          <BannerSmall
            key={state}
            state={state}
            outline={row.outline}
            withButton={row.withButton}
            onUndo={noop}
            onClose={noop}
          >
            Saved
          </BannerSmall>
        )),
      }))}
      caption="Without an outline, the Undo variants use the outline icons, as in Figma."
    />
  )
}

function BannerLargeStates() {
  return (
    <div className="not-prose my-[20px] grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-[16px]">
      {LARGE.map((state) => (
        <figure key={state} className="flex flex-col gap-[8px]">
          <BannerLarge
            state={state}
            title="Job assigned"
            subText="The Data Analyst role has been assigned to Alice"
            topAction={{ label: 'Cancel', onClick: noop }}
            onClose={noop}
            secondaryAction={{ label: 'Cancel', onClick: noop }}
            primaryAction={{ label: 'Cancel', onClick: noop }}
          />
          <figcaption className="body-l-regular text-text-secondary">
            {BANNER_LARGE_FIGMA_NAMES[state].replace(/^\S+ /, '')}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

export { BannerLargeStates, BannerSmallStates }
