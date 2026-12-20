'use client'

import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'

import { Divider } from '../notification/divider'

import {
  SEGMENTED_ITEM_LAYOUT_CLASSES,
  SegmentedControlItem,
  SegmentedItemContent,
} from './segmented-control-item'

/**
 * The options (and dividers) sit in a row of columns, each as wide as its
 * content. Not in Figma: when the row doesn't fit its container, the room
 * left is shared out evenly and each option takes up to what it needs, so
 * short options keep their full width and only the longest narrow, their
 * labels ending in "…". (A flex row would take room from every option in
 * step with its width, cutting short labels too.) The label layer uses the
 * same columns, so it stays lined up with the options.
 */
const COLUMNS = 'grid-flow-col auto-cols-[minmax(0,max-content)]'

interface SegmentedControlOption<Key extends string = string> {
  key: Key
  label: string
  /** Figma's "Show #️⃣ Counter": "· 12" after the label. */
  count?: number
}

interface SegmentedControlProps<Key extends string = string> {
  /** The options, in order. Figma draws 2 or 3. */
  options: ReadonlyArray<SegmentedControlOption<Key>>
  /** Key of the selected option. One option is always selected. */
  value: Key
  /** Called with the option's key on click and on the arrow keys. */
  onValueChange: (key: Key) => void
  /** Figma's "With Divider ?": a short upright line between each pair of options. */
  dividers?: boolean
  /**
   * Figma's "Toggle On" (default true): with two options, the track turns blue
   * while the second is selected, like a switch turned on. Set it to false for a
   * plain choice between two things, such as Emails and Events.
   */
  toggle?: boolean
  /** Names the group for screen readers. */
  'aria-label'?: string
  /** Or point at a visible label. */
  'aria-labelledby'?: string
  className?: string
}

/** Where the selected option sits in the track, and whether to slide there. */
interface BoxPosition {
  /** Which option it's under. */
  index: number
  left: number
  width: number
  trackWidth: number
  slide: boolean
}

// Not in Figma (asked for on 29 Nov 2026): the selected box slides from
// option to option, 250ms on a strong ease-in-out (Emil Kowalski's
// cubic-bezier(0.77, 0, 0.175, 1) for things moving on screen), and the track's colour
// fades with it. Off for reduced motion. Written out in full so Tailwind sees them.
const SLIDE = {
  box: 'transition-[transform,width] duration-250 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none',
  labels:
    'transition-[clip-path] duration-250 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none',
  track:
    'transition-[background-color] duration-250 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none',
}

/**
 * A row of options where one is always selected, shown raised on a track.
 * Figma: Inputs/SegmentedControl 🎛️ (9863:63492), values in
 * segmented-control.figma.ts.
 *
 * The raised look is one box that slides to the selected option, with a copy
 * of the labels in text/primary clipped to it on top, so the text darkens
 * exactly where the box is. Until the box is measured (and on the server)
 * the selected option draws the look itself.
 *
 * It's a radio group: Tab reaches the selected option, and the arrow keys
 * move the selection, wrapping at the ends. Keyboard changes don't slide.
 */
function SegmentedControl<Key extends string = string>({
  options,
  value,
  onValueChange,
  dividers = false,
  toggle = true,
  className = '',
  ...props
}: SegmentedControlProps<Key>): ReactNode {
  const groupRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [box, setBox] = useState<BoxPosition | null>(null)
  // The first placement, keyboard changes and resizes jump; clicks slide.
  const jumpNext = useRef(true)
  const lastBox = useRef<Omit<BoxPosition, 'slide'> | null>(null)
  const selectedIndex = options.findIndex((option) => option.key === value)
  // What the options say, so a new but equal options array doesn't re-measure.
  const optionsKey = options
    .map((o) => `${o.key}\u0000${o.label}\u0000${o.count ?? ''}`)
    .join('\u0001')

  useLayoutEffect(() => {
    const track = groupRef.current
    if (!track) return

    const measure = (slide: boolean) => {
      const item = itemRefs.current[selectedIndex]
      if (!item) {
        lastBox.current = null
        setBox(null)
        return
      }
      const trackRect = track.getBoundingClientRect()
      const itemRect = item.getBoundingClientRect()
      const next = {
        index: selectedIndex,
        left: itemRect.left - trackRect.left,
        width: itemRect.width,
        trackWidth: trackRect.width,
      }
      // Nothing moved (ResizeObserver's first call, a re-render): leave the
      // state alone, since dropping the transition mid-slide would end it.
      const last = lastBox.current
      if (
        last &&
        last.index === next.index &&
        Math.abs(last.left - next.left) < 0.01 &&
        Math.abs(last.width - next.width) < 0.01 &&
        Math.abs(last.trackWidth - next.trackWidth) < 0.01
      )
        return
      lastBox.current = next
      setBox({ ...next, slide })
    }

    measure(!jumpNext.current)
    jumpNext.current = false

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => measure(false))
    observer.observe(track)
    for (const item of itemRefs.current) if (item) observer.observe(item)
    return () => observer.disconnect()
    // optionsKey stands in for options.
  }, [selectedIndex, optionsKey, dividers])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = Math.max(selectedIndex, 0)
    let next = index
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % options.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
      next = (index - 1 + options.length) % options.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = options.length - 1
    else return

    const target = options[next]
    if (!target) return
    event.preventDefault()
    // Keyboard changes are instant, like the selection dropdown's.
    if (next !== selectedIndex) jumpNext.current = true
    onValueChange(target.key)
    itemRefs.current[next]?.focus()
  }

  // Figma: with 2 options and Toggle On, State 2 (the second selected) fills the
  // track with bg/Transparent/blue-accent light. Every other variant is
  // bg/Transparent/light. It follows the box, so the colour changes in the same
  // render as the slide starts and fades with it.
  const blueTrack = toggle && options.length === 2 && (box ? box.index : selectedIndex) === 1
  const slide = box?.slide ?? false

  return (
    // Figma: 2px padding, 5px corners, no gap, hugs its options and clips
    // them. 26px tall round the 22px options.
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={props['aria-label']}
      aria-labelledby={props['aria-labelledby']}
      className={`relative isolate inline-grid max-w-full shrink-0 ${COLUMNS} items-center overflow-clip rounded-sm-5 p-[2px] ${blueTrack ? 'bg-bg-transparent-blue-accent-light' : 'bg-bg-transparent-light'} ${slide ? SLIDE.track : ''} ${className}`}
      onKeyDown={handleKeyDown}
    >
      {box ? (
        // The raised look: Figma's bg/secondary with general shadow/x-small.
        // Under the options (they're positioned and come later), over the dividers.
        <span
          aria-hidden="true"
          data-part="box"
          className={`pointer-events-none absolute top-[2px] left-0 h-[22px] rounded-xs-4 bg-bg-secondary shadow-slots-xsmall ${slide ? SLIDE.box : ''}`}
          style={{ width: box.width, transform: `translateX(${box.left}px)` }}
        />
      ) : null}
      {options.map((option, index) => (
        <Fragment key={option.key}>
          {dividers && index > 0 ? (
            // Figma: the 1px Padded Divider turned upright, a 4 × 12 box
            // centred on the track.
            <span data-part="divider" className="flex h-[12px] shrink-0">
              <Divider padded orientation="vertical" />
            </span>
          ) : null}
          <SegmentedControlItem
            ref={(element) => {
              itemRefs.current[index] = element
            }}
            label={option.label}
            count={option.count}
            selected={option.key === value}
            raised={box === null}
            // Tab lands on the selected option (or the first, if none is).
            tabIndex={index === Math.max(selectedIndex, 0) ? 0 : -1}
            onClick={() => onValueChange(option.key)}
          />
        </Fragment>
      ))}
      {box ? (
        // The labels again in text/primary, laid out exactly like the options
        // and clipped to the box, so the text under the box is dark.
        <div
          aria-hidden="true"
          data-part="labels"
          className={`pointer-events-none absolute inset-0 grid ${COLUMNS} items-center p-[2px] text-text-primary ${slide ? SLIDE.labels : ''}`}
          style={{
            clipPath: `inset(0 ${box.trackWidth - box.left - box.width}px 0 ${box.left}px round 4px)`,
          }}
        >
          {options.map((option, index) => (
            <Fragment key={option.key}>
              {dividers && index > 0 ? <span className="h-[12px] w-[4px] shrink-0" /> : null}
              <span className={SEGMENTED_ITEM_LAYOUT_CLASSES}>
                <SegmentedItemContent label={option.label} count={option.count} />
              </span>
            </Fragment>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export { SegmentedControl }
export type { SegmentedControlOption, SegmentedControlProps }
