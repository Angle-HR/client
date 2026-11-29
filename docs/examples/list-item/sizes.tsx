import { ListItemDefault } from '@/components/ui/list'
import { Slots } from '@/components/ui/slots'

import { RowIcon } from './icon'

export default function ListItemSizes() {
  return (
    <div className="flex flex-wrap items-start gap-[24px]">
      {([32, 24] as const).map((size) => (
        <figure key={size} className="flex flex-col gap-[6px]">
          <Slots padding="tight" className="w-[220px]">
            <ul role="listbox" aria-label={`${size}px rows`} className="flex flex-col">
              {['Edit role', 'Email candidate', 'Schedule'].map((t, i) => (
                <ListItemDefault
                  key={t}
                  size={size}
                  mainText={t}
                  subText={i === 1 ? '3 new' : undefined}
                  icon={
                    <RowIcon
                      name={['pencil', 'envelope', 'calendar'][i]!}
                      size={size === 32 ? 14 : 13}
                    />
                  }
                />
              ))}
            </ul>
          </Slots>
          <figcaption className="text-caption-m text-text-tertiary">{size}px</figcaption>
        </figure>
      ))}
    </div>
  )
}
