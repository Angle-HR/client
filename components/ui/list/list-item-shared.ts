// Classes shared by the 32px / 24px list rows. Values from list-item.figma.ts.
import type { ListItemSize } from './list-item.figma'

/** Height and corner radius per Figma "🏗️ Height". */
const ROW_SIZE: Record<ListItemSize, string> = {
  32: 'h-[32px] rounded-sm-8',
  24: 'h-[24px] rounded-sm-7',
}

/** Hover dissolves in over 100ms "Ease in" and out over 100ms "Ease out". */
const ROW_MOTION = 'transition-colors duration-100 ease-figma-out hover:ease-figma-in'

export { ROW_MOTION, ROW_SIZE }
export type { ListItemSize }
