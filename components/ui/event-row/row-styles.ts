/** The event row's looks, shared with the rows drawn like it (an offer's). */

// All values from event-row.figma.ts. Class strings are spelled out so Tailwind sees them.
// The arrow everywhere on the card; only its buttons and links show the hand.
const ROW =
  'relative isolate cursor-default flex w-full flex-col rounded-lg-12 p-[8px] transition-colors duration-100 ease-figma-out'
const ACTIVE = 'bg-bg-transparent-lighter'
const HOVER = 'hover:bg-bg-transparent-lighter hover:ease-figma-in'
// Not in Figma: the hover fill and a 1px blue ring while the title has keyboard focus.
const FOCUS =
  'has-[[data-event-toggle]:focus-visible]:bg-bg-transparent-lighter has-[[data-event-toggle]:focus-visible]:outline-solid has-[[data-event-toggle]:focus-visible]:outline-1 has-[[data-event-toggle]:focus-visible]:-outline-offset-1 has-[[data-event-toggle]:focus-visible]:outline-bg-selection-controls-selected'
const TITLE = 'block truncate-cap text-trim-cap text-body-l font-semibold'
const LINE = 'text-body-xs text-trim-cap whitespace-nowrap text-text-secondary'
const LABEL =
  'w-[120px] shrink-0 text-body-xs text-trim-cap text-text-tertiary @max-[560px]:w-[80px]'

// EVENT_MOTION. Each state carries its own timing, so clicking again halfway
// turns the animation round from where it is.
const HEIGHT = {
  open: 'grid-rows-[1fr] duration-150',
  closed: 'grid-rows-[0fr] duration-120',
}
const DETAIL =
  'transition-[opacity,translate] ease-out-strong motion-reduce:translate-y-0 motion-reduce:transition-opacity'
const DETAIL_STATE = {
  open: 'translate-y-0 opacity-100 duration-120',
  closed: '-translate-y-[4px] opacity-0 duration-80',
}
// On small rows ⋮ leaves the other buttons for the top right, level with the title.
const MORE = '@max-[480px]:absolute @max-[480px]:top-0 @max-[480px]:right-0'

export { ROW, ACTIVE, HOVER, FOCUS, TITLE, LINE, LABEL, HEIGHT, DETAIL, DETAIL_STATE, MORE }
