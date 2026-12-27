import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ListItemButton } from '../list/list-item-button'
import { ListItemContent } from '../list/list-item-content'
import { ListItemCustomIllustration } from '../list/list-item-custom-illustration'
import { ListItemDefault } from '../list/list-item-default'
import { ListItemLocation } from '../list/list-item-location'
import { ListItemMultiSelect } from '../list/list-item-multi-select'
import { ListItemPicker } from '../list/list-item-picker'
import { ListItemProd } from '../list/list-item-prod'
import { ListItemRadioSelection } from '../list/list-item-radio-selection'
import { ListItemSelected } from '../list/list-item-selected'
import { ListItemToggle } from '../list/list-item-toggle'
import { ListItemWithIcon } from '../list/list-item-with-icon'
import {
  LIST_ITEM_BUTTON,
  LIST_ITEM_CONTENT,
  LIST_ITEM_CUSTOM_ILLUSTRATION,
  LIST_ITEM_DEFAULT,
  LIST_ITEM_MULTI_SELECT,
  LIST_ITEM_PICKER,
  LIST_ITEM_PROD,
  LIST_ITEM_RADIO,
  LIST_ITEM_SELECTED,
  LIST_ITEM_SIZES,
  LIST_ITEM_TOGGLE,
  LIST_ITEM_WITH_ICON,
  type ListItemSize,
} from '../list/list-item.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const classes = (el: Element | null | undefined) => (el?.getAttribute('class') ?? '').split(/\s+/)
const SIZES: ListItemSize[] = [32, 24]
const ICON = <svg data-testid="icon" />

/** "text-secondary" → "text-text-secondary"; "red-9" → "text-red-9". */
const text = (token: string) => (token.startsWith('text-') ? `text-${token}` : `text-${token}`)
const pad = (p: readonly number[]) =>
  p[1] === p[3] ? [`px-[${p[1]}px]`] : [`pl-[${p[3]}px]`, `pr-[${p[1]}px]`]
const rowSize = (s: ListItemSize) => [
  `h-[${LIST_ITEM_SIZES[s].height}px]`,
  `rounded-sm-${LIST_ITEM_SIZES[s].radius}`,
]
const noFade = (el: Element) => expect(classes(el).some((c) => /^opacity-/.test(c))).toBe(false)

describe('List item Content matches Figma (1093:25736)', () => {
  for (const size of SIZES) {
    const { icon, iconContainer: box } = LIST_ITEM_SIZES[size]
    it(`${size}px: ${icon}px icon, ${box.size}px container (r${box.radius}, p${box.padding})`, () => {
      const { container, rerender } = render(
        <ListItemContent mainText="A" icon={ICON} size={size} />,
      )
      expect(classes(container.querySelector('[data-list-item-icon]'))).toContain(
        `size-[${icon}px]`,
      )
      rerender(<ListItemContent mainText="A" icon={ICON} size={size} iconContainer />)
      expect(classes(container.querySelector('[data-list-item-icon]'))).toEqual(
        expect.arrayContaining([
          `size-[${box.size}px]`,
          `p-[${box.padding}px]`,
          `rounded-sm-${box.radius}`,
          `bg-${LIST_ITEM_CONTENT.iconContainerFill}`,
        ]),
      )
    })
  }

  it('main text Body/S text/Secondary, also on hover; icon Tetiary → Secondary on hover', () => {
    const { getByText, container } = render(<ListItemContent mainText="Main" icon={ICON} />)
    const main = classes(getByText('Main'))
    expect(main).toEqual(
      expect.arrayContaining(['text-body-s', text(LIST_ITEM_CONTENT.main.colour)]),
    )
    expect(main.some((c) => c.startsWith('group-hover'))).toBe(false)
    const icon = classes(container.querySelector('[data-list-item-icon]'))
    expect(icon).toEqual(
      expect.arrayContaining([
        text(LIST_ITEM_CONTENT.icon.rest),
        `group-hover/list-item:${text(LIST_ITEM_CONTENT.icon.hover)}`,
      ]),
    )
  })

  it('sub-text Body/xS text/light; "·" separators Body/S text/light; 6px and 4px gaps', () => {
    const { getByText, getAllByText, container } = render(
      <ListItemContent mainText="Main" subText="Sub" subTextAlignment="left" />,
    )
    expect(classes(getByText('Sub'))).toEqual(
      expect.arrayContaining(['text-body-xs', text(LIST_ITEM_CONTENT.sub.colour)]),
    )
    expect(classes(getAllByText('·')[0]!)).toEqual(
      expect.arrayContaining(['text-body-s', text(LIST_ITEM_CONTENT.separator.colour)]),
    )
    expect(classes(container.firstElementChild)).toContain(`gap-[${LIST_ITEM_CONTENT.gap}px]`)
    expect(classes(container.firstElementChild!.lastElementChild)).toContain(
      `gap-[${LIST_ITEM_CONTENT.textGap}px]`,
    )
  })

  it('right alignment: main text and sub-text fill equally', () => {
    const { getByText } = render(
      <ListItemContent mainText="Main" subText="Sub" subTextAlignment="right" />,
    )
    expect(classes(getByText('Main'))).toContain('flex-1')
    expect(classes(getByText('Sub').parentElement)).toEqual(
      expect.arrayContaining(['flex-1', 'justify-end']),
    )
  })
})

describe('List item Default matches Figma (2313:63615)', () => {
  for (const size of SIZES)
    for (const danger of [false, true])
      for (const state of ['rest', 'hover', 'disabled'] as const) {
        const spec = danger ? LIST_ITEM_DEFAULT.danger : LIST_ITEM_DEFAULT
        const colours = spec[state]
        it(`${size}px ${danger ? 'danger' : 'default'} ${state}`, () => {
          const { container, getByText } = render(
            <ListItemDefault
              mainText="Item"
              icon={ICON}
              size={size}
              danger={danger}
              state={state}
            />,
          )
          const row = container.querySelector('li')!
          expect(classes(row)).toEqual(
            expect.arrayContaining([
              'w-full',
              ...rowSize(size),
              ...pad(LIST_ITEM_DEFAULT.padding[size]),
              `gap-[${LIST_ITEM_DEFAULT.gap}px]`,
              'duration-100',
              'ease-figma-out',
              'hover:ease-figma-in',
            ]),
          )
          noFade(row)
          if (state === 'hover')
            expect(classes(row)).toContain(`bg-${(colours as { bg: string }).bg}`)
          if (state === 'disabled') expect(classes(row).some((c) => c.includes('bg-'))).toBe(false)
          expect(classes(getByText('Item'))).toContain(text(colours.text))
          expect(classes(container.querySelector('[data-list-item-icon]'))).toContain(
            text(colours.icon),
          )
        })
      }
})

describe('List item with Icon matches Figma (2336:64045)', () => {
  for (const size of SIZES)
    for (const state of ['rest', 'hover', 'disabled'] as const)
      it(`${size}px ${state}: trailing ${LIST_ITEM_WITH_ICON.trailing.icon} ${LIST_ITEM_WITH_ICON.trailing.colour}`, () => {
        const { container, getByText } = render(
          <ListItemWithIcon mainText="Item" icon={ICON} size={size} state={state} />,
        )
        const row = container.querySelector('li')!
        expect(classes(row)).toEqual(
          expect.arrayContaining([
            ...rowSize(size),
            ...pad(LIST_ITEM_WITH_ICON.padding[size]),
            'gap-[8px]',
            'ease-figma-in',
          ]),
        )
        noFade(row)
        const trailing = container.querySelector('[data-list-item-trailing]')!
        expect(classes(trailing)).toEqual(
          expect.arrayContaining(['size-[14px]', text(LIST_ITEM_WITH_ICON.trailing.colour)]),
        )
        expect(trailing.innerHTML).toContain(LIST_ITEM_WITH_ICON.trailing.icon)
        expect(classes(getByText('Item'))).toContain(
          text(state === 'disabled' ? LIST_ITEM_WITH_ICON.disabled.text : 'text-secondary'),
        )
      })
})

describe('List item Selected matches Figma (2336:64258)', () => {
  for (const size of SIZES)
    for (const type of ['list-item', 'tag'] as const)
      for (const selected of [false, true])
        it(`${size}px ${type} ${selected ? 'selected' : 'not selected'}`, () => {
          const { container } = render(
            <ListItemSelected
              type={type}
              mainText="Item"
              tagLabel="Tag"
              size={size}
              selected={selected}
            />,
          )
          const row = container.querySelector('li')!
          expect(classes(row)).toEqual(
            expect.arrayContaining([
              ...rowSize(size),
              ...pad(LIST_ITEM_SELECTED.padding[size]),
              'gap-[8px]',
            ]),
          )
          const check = container.querySelector('[data-list-item-trailing]')
          if (selected) {
            expect(classes(check)).toContain(text(LIST_ITEM_SELECTED.trailing.colour))
            expect(check!.innerHTML).toContain(LIST_ITEM_SELECTED.trailing.icon)
          } else expect(check).toBeNull()
          if (type === 'list-item') {
            // Selecting a row only adds the check mark: the text keeps its grey.
            const main = container.querySelector('[data-truncates]')!
            expect(classes(main)).toContain(text(LIST_ITEM_CONTENT.main.colour))
            expect(main.className).not.toContain('text-primary')
          }
          if (type === 'tag') {
            expect(container.innerHTML).toContain('tags-green')
            expect(container.querySelector('button')).not.toBeNull() // removable
          }
        })
})

describe('List item Multi-Select matches Figma (1435:25352)', () => {
  for (const size of SIZES)
    for (const selected of [false, true]) {
      const cb = LIST_ITEM_MULTI_SELECT.checkbox[size]
      it(`${size}px ${selected ? 'checked' : 'unchecked'}: ${cb.box}px box, r${cb.radius}`, () => {
        const { container } = render(
          <ListItemMultiSelect mainText="Item" size={size} selected={selected} />,
        )
        const row = container.querySelector('li')!
        expect(classes(row)).toEqual(
          expect.arrayContaining([
            ...rowSize(size),
            ...pad(LIST_ITEM_MULTI_SELECT.padding[size]),
            'gap-[8px]',
            'duration-100',
          ]),
        )
        const box = container.querySelector('[data-list-item-checkbox]')!
        expect(classes(box)).toContain(`size-[${cb.box}px]`)
        // Figma: a click checks or unchecks over 100ms, ease in.
        const click = LIST_ITEM_MULTI_SELECT.motion.click
        expect(classes(box)).toEqual(
          expect.arrayContaining([`duration-${click.ms}`, `ease-figma-${click.easing.slice(5)}`]),
        )
        if (selected) {
          expect(classes(box)).toEqual(
            expect.arrayContaining([
              `bg-${LIST_ITEM_MULTI_SELECT.checkbox.checked.fill}`,
              text(LIST_ITEM_MULTI_SELECT.checkbox.checked.icon),
            ]),
          )
          expect(box.firstElementChild).toHaveStyle({ width: `${cb.icon}px` })
        } else {
          expect(classes(box)).toContain(
            `shadow-[inset_0_0_0_${cb.stroke}px_var(--color-${LIST_ITEM_MULTI_SELECT.checkbox.unchecked.stroke})]`,
          )
          expect(box.firstElementChild).toBeNull()
        }
      })
    }
})

describe('List item Button matches Figma (2336:64697)', () => {
  const btn = <button type="button">b</button>
  for (const size of SIZES)
    for (const count of ['one', 'two', 'three'] as const)
      for (const always of [false, true])
        it(`${size}px, ${count} button(s), ${always ? 'always shown' : 'on hover'}`, () => {
          const { container } = render(
            <ListItemButton
              mainText="Item"
              size={size}
              button={count}
              alwaysShowButton={always}
              trailingButton={btn}
              trailingButton2={btn}
              trailingButton3={btn}
            />,
          )
          const row = container.querySelector('li')!
          expect(classes(row)).toEqual(
            expect.arrayContaining([
              ...rowSize(size),
              ...pad(LIST_ITEM_BUTTON.padding[size]),
              'gap-[8px]',
            ]),
          )
          const group = container.querySelector('[data-list-item-buttons]')!
          expect(group.children).toHaveLength({ one: 1, two: 2, three: 3 }[count])
          expect(classes(group)).toContain(`gap-[${LIST_ITEM_BUTTON.button.groupGap}px]`)
          expect(classes(group)).toContain(always ? 'opacity-100' : 'opacity-0')
          if (!always) expect(classes(group)).toContain('group-hover/list-item:opacity-100')
        })

  it('Type Tag shows the green removable tag', () => {
    const { container } = render(<ListItemButton type="tag" tagLabel="Tag" />)
    expect(container.innerHTML).toContain('tags-green')
  })
})

describe('List item Toggle matches Figma (4393:25519)', () => {
  for (const size of SIZES)
    for (const padded of [true, false])
      for (const position of ['right', 'left'] as const)
        it(`${size}px, ${padded ? 'padded' : 'flush'}, toggle ${position}: gap ${LIST_ITEM_TOGGLE.gap[position]}, no radius, no hover`, () => {
          const { container } = render(
            <ListItemToggle
              mainText="Item"
              subText="Sub"
              size={size}
              padded={padded}
              togglePosition={position}
            />,
          )
          const row = container.firstElementChild!
          expect(classes(row)).toEqual(
            expect.arrayContaining([`h-[${size}px]`, `gap-[${LIST_ITEM_TOGGLE.gap[position]}px]`]),
          )
          // The toggle comes first on the left, last on the right.
          const toggleAt = [...row.children].findIndex(
            (el) => el.querySelector('[role="switch"]') || el.getAttribute('role') === 'switch',
          )
          expect(toggleAt).toBe(position === 'left' ? 0 : row.children.length - 1)
          expect(classes(row).includes('px-[6px]')).toBe(padded)
          expect(classes(row).some((c) => c.startsWith('hover:') || c.startsWith('rounded'))).toBe(
            false,
          )
          expect(container.textContent).toContain('·') // left-aligned sub-text
        })
})

describe('List item Radio selection matches Figma (2906:32286)', () => {
  for (const layout of ['inline', 'top'] as const)
    it(`${layout}: ${LIST_ITEM_RADIO.text[layout].first} line first`, () => {
      const { getByText } = render(
        <ListItemRadioSelection label="Label" value="Value" layout={layout} />,
      )
      const label = getByText('Label')
      const value = getByText('Value')
      expect(classes(label)).toEqual(
        expect.arrayContaining(['text-body-xs', 'text-text-secondary']),
      )
      expect(classes(value)).toEqual(
        expect.arrayContaining(['text-body-s', 'font-medium', 'text-text-primary']),
      )
      const first = layout === 'inline' ? label : value
      expect(classes(first.parentElement)).toContain(
        `h-[${LIST_ITEM_RADIO.text.firstLineHeight}px]`,
      )
      const [t, , b] = LIST_ITEM_RADIO.text[layout].padding
      expect(classes(first.parentElement!.parentElement)).toEqual(
        expect.arrayContaining(
          t === b ? [`py-[${t}px]`, 'gap-[10px]'] : [`pt-[${t}px]`, `pb-[${b}px]`, 'gap-[10px]'],
        ),
      )
    })

  it('rest: p4 (3 + the 1px stroke), r14, gap 4, transparent stroke, hover fills bg/input/hover', () => {
    const { container } = render(<ListItemRadioSelection label="L" value="V" />)
    expect(classes(container.firstElementChild)).toEqual(
      expect.arrayContaining([
        'p-[3px]',
        'border',
        'rounded-xl-14',
        'gap-[4px]',
        'border-transparent',
        'hover:bg-bg-input-hover',
        'duration-100',
        'ease-figma-out',
      ]),
    )
  })

  it('disabled: bg/input/disabled + border/input/disabled, label text/light, not faded', () => {
    const { container, getByText } = render(<ListItemRadioSelection label="L" value="V" disabled />)
    const row = container.firstElementChild!
    expect(classes(row)).toEqual(
      expect.arrayContaining(['bg-bg-input-disabled', 'border-border-input-disabled']),
    )
    noFade(row)
    expect(classes(getByText('L'))).toContain('text-text-light')
    expect(classes(getByText('V'))).toContain('text-text-primary')
  })

  it('the radio is the 24px one (Text size 13.8px)', () => {
    const { container } = render(<ListItemRadioSelection label="L" value="V" />)
    expect(container.querySelector('.size-\\[24px\\]')).not.toBeNull()
  })

  it('aligns to the top, and the sub line keeps its 19.2px line when it wraps', () => {
    expect(LIST_ITEM_RADIO.align).toBe('top')
    const { container, getByText } = render(
      <ListItemRadioSelection label="L" value="V" layout="top" />,
    )
    const row = classes(container.firstElementChild)
    expect(row).toContain('items-start')
    expect(row).not.toContain('items-center')
    expect(LIST_ITEM_RADIO.text.subLineHeight).toBe(19.2)
    expect(classes(getByText('L'))).toEqual(
      expect.arrayContaining(['leading-19_2', 'text-trim-cap-lines']),
    )
  })

  it('clicking anywhere on the row selects it; the radio is named in reading order', () => {
    const onSelect = vi.fn()
    const { getByText, getByRole } = render(
      <ListItemRadioSelection label="See the job" value="View" layout="top" onSelect={onSelect} />,
    )
    fireEvent.click(getByText('See the job'))
    expect(onSelect).toHaveBeenCalledWith('View')
    expect(getByRole('radio', { name: 'View, See the job' })).toBeTruthy()
  })

  for (const layout of ['inline', 'top'] as const)
    it(`${layout}: the check mark sits ${LIST_ITEM_RADIO.check.gap}px after the first line's text`, () => {
      const { getByText, getByTestId } = render(
        <ListItemRadioSelection
          label="Label"
          value="Value"
          layout={layout}
          labelIcon={<i data-testid="icon" />}
        />,
      )
      const first = getByText(layout === 'inline' ? 'Label' : 'Value')
      const icon = getByTestId('icon')
      expect(icon.parentElement).toBe(first.parentElement)
      expect(icon.previousElementSibling).toBe(first)
      expect(classes(first.parentElement)).toContain(`gap-[${LIST_ITEM_RADIO.check.gap}px]`)
    })

  it(`ListItemLocation's check: ${LIST_ITEM_RADIO.check.size}px, ${LIST_ITEM_RADIO.check.colour}, in every selected state`, () => {
    for (const state of ['selected', 'selected-hover'] as const) {
      const { container, unmount } = render(
        <ListItemLocation address="12 Allen Avenue" state={state} showCheckMark />,
      )
      const check = container.querySelector('[data-list-item-check]')!
      expect(classes(check)).toEqual(
        expect.arrayContaining([
          `size-[${LIST_ITEM_RADIO.check.size}px]`,
          text(LIST_ITEM_RADIO.check.colour),
        ]),
      )
      expect(classes(check).some((c) => /^(text-black|opacity-)/.test(c))).toBe(false)
      unmount()
    }
    // Code only: it shows while the row is selected.
    const { container } = render(<ListItemLocation address="12 Allen Avenue" showCheckMark />)
    expect(container.querySelector('[data-list-item-check]')).toBeNull()
  })
})

describe('List item Picker matches Figma (1127:43938)', () => {
  it(`disabled title is ${LIST_ITEM_PICKER.states.disabled.title} (Figma oddity)`, () => {
    const { getByText } = render(<ListItemPicker title="Item" disabled />)
    expect(classes(getByText('Item').parentElement!)).toEqual(
      expect.arrayContaining(['text-body-m', 'h-[10px]']),
    )
  })
  it('other states keep Body/xS SemiBold', () => {
    const { getByText } = render(<ListItemPicker title="Item" />)
    expect(classes(getByText('Item').parentElement!)).toEqual(
      expect.arrayContaining(['body-xs-semibold', 'h-[9px]']),
    )
  })
  it('not in Figma: a long title ends in "…" inside the card, in both layouts', () => {
    const { getByText, rerender } = render(<ListItemPicker title="Benachrichtigungen" />)
    expect(classes(getByText('Benachrichtigungen'))).toContain('truncate-cap')
    rerender(<ListItemPicker title="Benachrichtigungen" layout="vertical" />)
    expect(classes(getByText('Benachrichtigungen'))).toContain('truncate-cap')
  })
})

describe('List item Prod matches Figma (9312:558407)', () => {
  const P = LIST_ITEM_PROD
  const parts = (el: HTMLElement) => {
    const row = el.querySelector('li')!
    const [title, sub] = [...row.querySelectorAll('.text-trim-cap')].filter((n) =>
      n.className.includes('text-body'),
    )
    return { row, title, sub, number: row.querySelector('[data-list-item-number] span')! }
  }
  for (const state of ['rest', 'hover', 'disabled'] as const) {
    it(state, () => {
      const { container } = render(
        <ul>
          <ListItemProd state={state} title="T" subText="S" />
        </ul>,
      )
      const { row, title, sub, number } = parts(container)
      expect(classes(row)).toEqual(
        expect.arrayContaining([`p-[${P.padding}px]`, `rounded-xl-${P.radius}`, 'items-start']),
      )
      // Figma: hover fades in and out over 100ms, ease out both ways.
      expect(classes(row)).toEqual(
        expect.arrayContaining([`duration-${P.motion.duration}`, 'ease-figma-out']),
      )
      expect(classes(row).some((c) => c.includes('ease-figma-in'))).toBe(false)
      if (state === 'hover') expect(classes(row)).toContain(`bg-${P.hover.bg}`)
      else expect(classes(row).some((c) => /^bg-/.test(c))).toBe(false)
      expect(classes(title)).toEqual(
        expect.arrayContaining(['text-body-l', 'font-medium', text(P[state].title)]),
      )
      expect(classes(sub)).toEqual(
        expect.arrayContaining(['text-body-m', 'font-regular', text(P[state].sub)]),
      )
      expect(classes(number)).toEqual(
        expect.arrayContaining(['mono-caption-m-medium', text(P[state].number)]),
      )
      noFade(row)
    })
  }
  it('lays out the number box and text like Figma', () => {
    const { container } = render(
      <ul>
        <ListItemProd />
      </ul>,
    )
    const box = container.querySelector('[data-list-item-number]')!
    expect(classes(box)).toContain(`size-[${P.number.box}px]`)
    const col = box.nextElementSibling!
    const [t, r, b, l] = P.text.padding
    expect(classes(col)).toEqual(
      expect.arrayContaining([
        `gap-[${P.text.gap}px]`,
        `pt-[${t}px]`,
        `pr-[${r}px]`,
        `pb-[${b}px]`,
        `pl-[${l}px]`,
      ]),
    )
    expect(classes(col.children[0])).toContain(`h-[${P.text.titleRow}px]`)
    expect(classes(col.children[1])).toContain(`h-[${P.text.subRow}px]`)
  })
  it('hides the number, title, sub-text and shows the check mark on request', () => {
    const { container } = render(
      <ul>
        <ListItemProd showNumber={false} showSubtext={false} showCheckMark />
      </ul>,
    )
    expect(container.querySelector('[data-list-item-number]')).toBeNull()
    expect(container.querySelector('.text-body-m')).toBeNull()
    const check = container.querySelector('[data-list-item-check]')!
    expect(classes(check)).toEqual(
      expect.arrayContaining([`size-[${P.check.size}px]`, text(P.check.colour)]),
    )
    expect(classes(check)).not.toContain('text-black')
    expect(check.parentElement!.className).toContain(`gap-[${P.check.gap}px]`)
    const { container: c2 } = render(
      <ul>
        <ListItemProd showTitle={false} />
      </ul>,
    )
    expect(c2.querySelector('.text-body-l')).toBeNull()
  })
  it('disabled ignores clicks', () => {
    let n = 0
    const { container } = render(
      <ul>
        <ListItemProd disabled onClick={() => n++} />
      </ul>,
    )
    container.querySelector('li')!.click()
    expect(n).toBe(0)
    expect(container.querySelector('li')!.getAttribute('aria-disabled')).toBe('true')
  })
})

describe('List item Custom illustration matches Figma (9005:497914)', () => {
  const C = LIST_ITEM_CUSTOM_ILLUSTRATION
  const cases = [
    ['rest', false, C.rest],
    ['hover', false, C.hover],
    ['rest', true, C.selected],
    ['hover', true, C['selected-hover']],
  ] as const
  for (const [state, selected, look] of cases) {
    it(`${state}, selected ${selected}`, () => {
      const { container } = render(
        <ul>
          <ListItemCustomIllustration
            title="Create with AI"
            subText="Sub"
            state={state}
            selected={selected}
          />
        </ul>,
      )
      const row = container.querySelector('li')!
      const cls = classes(row)
      expect(cls).toEqual(
        expect.arrayContaining([
          `p-[${C.padding}px]`,
          'border',
          `gap-[${C.gap}px]`,
          'rounded-xl-20',
          `bg-${look.bg}`,
        ]),
      )
      expect(cls).toContain(look.stroke ? `border-${look.stroke}` : 'border-transparent')
      expect(cls.some((c) => /^(transition|duration)/.test(c))).toBe(false)
      expect(cls.filter((c) => /^bg-/.test(c))).toHaveLength(1)
      expect(row.getAttribute('aria-selected')).toBe(String(selected))
    })
  }
  it('text, tag and default tile follow Figma', () => {
    const { container } = render(
      <ul>
        <ListItemCustomIllustration title="T" subText="S" />
      </ul>,
    )
    const title = container.querySelector('.text-body-l')!
    expect(classes(title)).toEqual(expect.arrayContaining(['font-semibold', text(C.title.colour)]))
    expect(classes(title.parentElement)).toEqual(
      expect.arrayContaining([`gap-[${C.titleGap}px]`, 'h-[14px]']),
    )
    expect(classes(title.parentElement!.parentElement)).toContain(`gap-[${C.textGap}px]`)
    expect(classes(container.querySelector('.text-body-s'))).toEqual(
      expect.arrayContaining(['font-regular', text(C.sub.colour)]),
    )
    expect(container.textContent).toContain(C.tag.label)
    const tile = container.querySelector('[data-list-item-illustration]')!
    expect(classes(tile)).toEqual(
      expect.arrayContaining([
        `w-[${C.slot.width}px]`,
        `h-[${C.slot.height}px]`,
        `rounded-[${C.slot.radius}px]`,
        text(C.slot.iconColour),
      ]),
    )
    expect(tile.className).toContain(
      `inset_0_0_0_${C.slot.stroke}px_var(--color-${C.slot.strokeColour})`,
    )
  })
  it('takes its own illustration and hides the tag', () => {
    const { container } = render(
      <ul>
        <ListItemCustomIllustration
          title="T"
          illustration={<span data-testid="pic" />}
          showTag={false}
        />
      </ul>,
    )
    expect(container.querySelector('[data-list-item-illustration]')).toBeNull()
    expect(container.querySelector('[data-testid="pic"]')).not.toBeNull()
    expect(container.textContent).not.toContain(C.tag.label)
  })
})

describe('every list item colour is mapped', () => {
  const tokens = [
    LIST_ITEM_CONTENT.main.colour,
    LIST_ITEM_CONTENT.sub.colour,
    LIST_ITEM_CONTENT.icon.rest,
    LIST_ITEM_CONTENT.icon.hover,
    LIST_ITEM_CONTENT.iconContainerFill,
    LIST_ITEM_DEFAULT.hover.bg,
    LIST_ITEM_DEFAULT.disabled.text,
    LIST_ITEM_DEFAULT.danger.rest.text,
    LIST_ITEM_DEFAULT.danger.hover.bg,
    LIST_ITEM_DEFAULT.danger.disabled.text,
    LIST_ITEM_WITH_ICON.trailing.colour,
    LIST_ITEM_SELECTED.trailing.colour,
    LIST_ITEM_MULTI_SELECT.checkbox.checked.fill,
    LIST_ITEM_MULTI_SELECT.checkbox.checked.icon,
    LIST_ITEM_MULTI_SELECT.checkbox.unchecked.stroke,
    ...Object.values(LIST_ITEM_RADIO.states).flatMap(
      (s) => [s.bg, s.stroke].filter(Boolean) as string[],
    ),
    ...(['rest', 'hover', 'selected', 'selected-hover'] as const).flatMap(
      (k) =>
        [LIST_ITEM_CUSTOM_ILLUSTRATION[k].bg, LIST_ITEM_CUSTOM_ILLUSTRATION[k].stroke].filter(
          Boolean,
        ) as string[],
    ),
    LIST_ITEM_CUSTOM_ILLUSTRATION.slot.strokeColour,
    LIST_ITEM_PROD.disabled.title,
    LIST_ITEM_PROD.disabled.sub,
    LIST_ITEM_PROD.check.colour,
    LIST_ITEM_RADIO.check.colour,
    ...Object.values(LIST_ITEM_PICKER.states).flatMap(
      (s) => [s.bg, s.stroke, s.text].filter(Boolean) as string[],
    ),
  ]
  for (const token of tokens) it(token, () => expect(globals).toContain(`--color-${token}:`))
})
