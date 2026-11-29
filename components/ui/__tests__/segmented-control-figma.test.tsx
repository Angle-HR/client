import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { SegmentedControl } from '../segmented-control/segmented-control'
import { SegmentedControlItem } from '../segmented-control/segmented-control-item'
import {
  SEGMENTED_COLOURS,
  SEGMENTED_CONTROL,
  SEGMENTED_DIVIDER,
  SEGMENTED_FIGMA_SLIPS,
  SEGMENTED_ITEM_FIGMA_NAMES,
  SEGMENTED_ITEM_LAYOUT,
  SEGMENTED_ITEM_STATES,
  type SegmentedItemFigmaState,
} from '../segmented-control/segmented-control.figma'

const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const shadows = readFileSync(join(process.cwd(), 'styles/design-system/shadows.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

const STROKE_SHADOW = (token: string) =>
  `shadow-[inset_0_0_0_0.5px_var(--color-${token}),var(--shadow-slots-xsmall)]`

const OPTIONS = [
  { key: 'list', label: 'List' },
  { key: 'board', label: 'Board' },
  { key: 'calendar', label: 'Calendar' },
] as const

function renderItem(state: SegmentedItemFigmaState) {
  const selected = state === 'selected' || state === 'selectedHover'
  const pinned = state === 'hover' || state === 'selectedHover' ? 'hover' : undefined
  render(
    <div role="radiogroup" aria-label="Example">
      <SegmentedControlItem label="Text" selected={selected} state={pinned} />
    </div>,
  )
  return screen.getByRole('radio')
}

describe('SegmentedControl-items matches Figma (9863:63447)', () => {
  for (const state of Object.keys(SEGMENTED_ITEM_STATES) as SegmentedItemFigmaState[]) {
    const spec = SEGMENTED_ITEM_STATES[state]
    it(`${SEGMENTED_ITEM_FIGMA_NAMES[state]}: ${spec.bg} fill, ${spec.stroke ?? 'no'} stroke, ${spec.shadow ?? 'no'} shadow, ${spec.label} label`, () => {
      const c = classes(renderItem(state))
      if (spec.bg === 'transparent') expect(c.some((x) => /^bg-/.test(x))).toBe(false)
      else expect(c).toContain(`bg-${spec.bg}`)
      expect(c).toContain(`text-${spec.label}`)
      const restShadows = c.filter((x) => x.startsWith('shadow-'))
      if (spec.stroke) expect(restShadows).toEqual([STROKE_SHADOW(spec.stroke)])
      else if (spec.shadow) expect(restShadows).toEqual([spec.shadow])
      else expect(restShadows).toEqual([])
    })
  }

  it('layout: 22px tall, 8.5px each side (8 + the 0.5px stroke Figma counts), 4px gap, 4px corners', () => {
    const c = classes(renderItem('rest'))
    const { padding, stroke, gap, radius, height } = SEGMENTED_ITEM_LAYOUT
    expect(c).toEqual(
      expect.arrayContaining([
        `h-[${height}px]`,
        `px-[${padding.x + stroke}px]`,
        `gap-[${gap}px]`,
        `rounded-xs-${radius}`,
        'items-center',
        'justify-center',
        'whitespace-nowrap',
      ]),
    )
    // The 22px comes from 6 + 0.5 + 9 (cap height) + 0.5 + 6.
    expect(padding.y * 2 + stroke * 2 + 9).toBe(height)
  })

  it('label: Body/xS Medium trimmed to cap height', () => {
    renderItem('rest')
    expect(classes(screen.getByText('Text'))).toEqual(
      expect.arrayContaining(['text-trim-cap', 'text-body-xs', 'font-medium']),
    )
  })

  it('real hover: unselected gets the fill and text/primary; selected gets the 0.5px stroke', () => {
    const { unmount } = render(<SegmentedControlItem label="Text" />)
    expect(classes(screen.getByRole('radio'))).toEqual(
      expect.arrayContaining(['hover:bg-bg-transparent-lighter', 'hover:text-text-primary']),
    )
    unmount()
    render(<SegmentedControlItem label="Text" selected />)
    expect(classes(screen.getByRole('radio'))).toContain(
      `hover:${STROKE_SHADOW('border-transparent-medium')}`,
    )
  })

  it('every change is instant: no transition classes', () => {
    for (const state of Object.keys(SEGMENTED_ITEM_STATES) as SegmentedItemFigmaState[]) {
      const { unmount } = render(
        <SegmentedControlItem label="Text" selected={state.startsWith('selected')} />,
      )
      expect(classes(screen.getByRole('radio')).some((x) => /transition|duration/.test(x))).toBe(
        false,
      )
      unmount()
    }
  })

  it('counter: the tab counter, 4px after the label, centred on it', () => {
    render(<SegmentedControlItem label="Text" count={3} />)
    const number = screen.getByText('3')
    const counter = number.parentElement!
    expect(classes(counter)).toEqual(
      expect.arrayContaining(['text-caption-m', 'text-text-tertiary', 'gap-[3px]']),
    )
    expect(counter.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(counter.parentElement).toBe(screen.getByRole('radio'))
  })

  it('no counter without a count', () => {
    render(<SegmentedControlItem label="Text" />)
    expect(screen.getByRole('radio').children).toHaveLength(1)
  })
})

describe('SegmentedControl matches Figma (9863:63492)', () => {
  it('track: 2px padding, 5px corners, bg/Transparent/light, clips, hugs', () => {
    render(
      <SegmentedControl
        aria-label="View"
        options={OPTIONS}
        value="list"
        onValueChange={() => {}}
      />,
    )
    const c = classes(screen.getByRole('radiogroup'))
    expect(c).toEqual(
      expect.arrayContaining([
        `p-[${SEGMENTED_CONTROL.padding}px]`,
        `rounded-sm-${SEGMENTED_CONTROL.radius}`,
        `bg-${SEGMENTED_CONTROL.bg}`,
        'overflow-clip',
        'inline-flex',
        'items-center',
      ]),
    )
    expect(c.some((x) => x.startsWith('gap-'))).toBe(false)
  })

  it('the selected option is raised; the others are at rest', () => {
    render(
      <SegmentedControl
        aria-label="View"
        options={OPTIONS}
        value="board"
        onValueChange={() => {}}
      />,
    )
    const radios = screen.getAllByRole('radio')
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
    expect(classes(radios[1]!)).toContain('bg-bg-secondary')
    expect(classes(radios[0]!)).toContain('text-text-secondary')
  })

  it('keeps the grey track whichever option is selected (Figma slip not copied)', () => {
    const two = OPTIONS.slice(0, 2)
    render(
      <SegmentedControl aria-label="View" options={two} value="board" onValueChange={() => {}} />,
    )
    const c = classes(screen.getByRole('radiogroup'))
    expect(c).toContain('bg-bg-transparent-light')
    expect(c).not.toContain(`bg-${SEGMENTED_FIGMA_SLIPS.twoOptionsStateTwoTrack}`)
  })

  it('dividers: a 1px padded Divider between each pair, 12px tall, none at the ends', () => {
    const { container } = render(
      <SegmentedControl
        aria-label="View"
        options={OPTIONS}
        value="list"
        onValueChange={() => {}}
        dividers
      />,
    )
    const group = screen.getByRole('radiogroup')
    const kids = [...group.children]
    expect(kids.map((k) => (k.getAttribute('role') === 'radio' ? 'item' : 'divider'))).toEqual([
      'item',
      'divider',
      'item',
      'divider',
      'item',
    ])
    const holder = kids[1]!
    expect(classes(holder)).toContain(`h-[${SEGMENTED_DIVIDER.box.height}px]`)
    const divider = holder.firstElementChild!
    expect(divider).toHaveAttribute('aria-hidden', 'true')
    expect(classes(divider)).toEqual(expect.arrayContaining(['px-[2px]', 'self-stretch']))
    const svg = container.querySelector('svg')!
    expect(classes(svg)).toContain(`stroke-${SEGMENTED_DIVIDER.token}`)
    expect(svg.querySelector('line')).toHaveAttribute(
      'stroke-width',
      String(SEGMENTED_DIVIDER.width),
    )
  })

  it('no dividers by default', () => {
    render(
      <SegmentedControl
        aria-label="View"
        options={OPTIONS}
        value="list"
        onValueChange={() => {}}
      />,
    )
    expect(screen.getByRole('radiogroup').children).toHaveLength(3)
  })

  it('click selects; Tab reaches only the selected option; arrows move and wrap', () => {
    function Demo({ onChange }: { onChange: (key: string) => void }) {
      const [value, setValue] = useState<string>('list')
      return (
        <SegmentedControl
          aria-label="View"
          options={OPTIONS}
          value={value}
          onValueChange={(key) => {
            setValue(key)
            onChange(key)
          }}
        />
      )
    }
    const onChange = vi.fn()
    render(<Demo onChange={onChange} />)
    const radios = () => screen.getAllByRole('radio')
    expect(radios().map((r) => r.tabIndex)).toEqual([0, -1, -1])

    fireEvent.click(radios()[2]!)
    expect(onChange).toHaveBeenLastCalledWith('calendar')
    expect(radios().map((r) => r.tabIndex)).toEqual([-1, -1, 0])

    radios()[2]!.focus()
    fireEvent.keyDown(radios()[2]!, { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith('list')
    expect(radios()[0]).toHaveFocus()
    fireEvent.keyDown(radios()[0]!, { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith('calendar')
    fireEvent.keyDown(radios()[2]!, { key: 'Home' })
    expect(onChange).toHaveBeenLastCalledWith('list')
  })
})

describe('segmented control tokens exist', () => {
  it('every colour token the spec names is in tokens.css, and the shadow in shadows.css', () => {
    for (const name of Object.keys(SEGMENTED_COLOURS)) expect(tokens).toContain(`--${name}:`)
    expect(shadows).toContain('--shadow-slots-xsmall: 0 0.5px 1px #00000014')
  })
})
