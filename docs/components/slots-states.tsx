// Every Slots variant in Figma (slots.figma.ts), each the real component.
import { Slots, type SlotsShadow } from '@/components/ui/slots'
import { SLOTS_VARIANTS, type SlotsFigmaShadow } from '@/components/ui/slots/slots.figma'

import { StateTable } from './state-table'

const SHADOW: Record<SlotsFigmaShadow, SlotsShadow> = {
  'x-small': 'xsmall',
  small: 'small',
  medium: 'medium',
  large: 'large',
}

function Filler() {
  return (
    <>
      {['First', 'Second', 'Third'].map((text) => (
        <p
          key={text}
          className="flex h-[24px] items-center rounded-sm-8 bg-bg-transparent-light px-[6px] text-body-s text-text-secondary"
        >
          {text}
        </p>
      ))}
    </>
  )
}

function SlotsStates() {
  const rows = (['default', 'tight'] as const).map((padding, i) => ({
    label: padding === 'default' ? '8px · 4px gap' : '4px · no gap',
    divider: i > 0,
    cells: (['neutral', 'light'] as const).map((bg) => (
      <div key={bg} className="flex flex-col gap-[16px] py-[8px]">
        {SLOTS_VARIANTS.filter(
          (v) => v.bg === bg && (v.padding === '8px') === (padding === 'default'),
        ).map((v) => (
          <figure key={v.shadow} className="flex flex-col gap-[6px]">
            <Slots
              background={bg}
              padding={padding}
              shadow={SHADOW[v.shadow]}
              className="w-[180px]"
            >
              <Filler />
            </Slots>
            <figcaption className="text-caption-m text-text-tertiary">{v.shadow} shadow</figcaption>
          </figure>
        ))}
      </div>
    )),
  }))
  return (
    <StateTable
      columns={['neutral', 'light']}
      rows={rows}
      caption="The ten variants in Figma, by padding and background. Large is always on the light background with 14px corners."
    />
  )
}

export { SlotsStates }
