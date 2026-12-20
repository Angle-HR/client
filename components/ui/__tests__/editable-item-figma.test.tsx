import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { IconButton } from '../button/icon-button'
import { ICON_BUTTON_FIGMA } from '../button/icon-button.figma'
import { DropdownItem, EditableItem, EditableItemAdd } from '../editable-item'
import {
  DROPDOWN_ITEM,
  EDITABLE_ITEM_BOX,
  EDITABLE_ITEM_COLOURS,
  EDITABLE_ITEM_CONTROLS,
  EDITABLE_ITEM_DRAG,
  EDITABLE_ITEM_MOTION,
  EDITABLE_ITEM_STATES,
  type EditableItemControl,
  type EditableItemState,
} from '../editable-item/editable-item.figma'

const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
const maskOf = (el: Element) => (el as HTMLElement).style.maskImage.replace(/"/g, '')

const STATES: EditableItemState[] = ['rest', 'hover', 'active']
const CONTROLS = Object.keys(EDITABLE_ITEM_CONTROLS) as EditableItemControl[]

/** The inset 0.5px stroke, plus the state's shadow, as one class. */
function strokeClass(state: EditableItemState | 'next') {
  const spec = EDITABLE_ITEM_STATES[state]
  const stroke = `inset_0_0_0_${EDITABLE_ITEM_BOX.strokeWidth}px_var(--color-${spec.stroke})`
  return `shadow-[${stroke}${spec.shadow ? `,var(--${spec.shadow})` : ''}]`
}

/** The box, its control row, the glyph and the label field of a rendered item. */
function parts(container: HTMLElement) {
  const box = container.querySelector('[data-part="box"]') as HTMLElement
  const row = box.firstElementChild as HTMLElement
  const glyph = row.querySelector('[inert]') as HTMLElement
  const input = row.querySelector('input[type="text"]') as HTMLInputElement
  const grip = container.querySelector('button')
  return { box, row, glyph, input, grip }
}

describe('Editable-items: every Figma variant', () => {
  for (const padded of [true, false]) {
    for (const draggable of [false, true]) {
      for (const state of STATES) {
        const name = `${EDITABLE_ITEM_STATES[state].figma}, Draggable=${draggable ? 'yes' : 'no'}, With Padding=${padded ? 'Yes' : 'no'}`
        it(name, () => {
          const { container } = render(
            <EditableItem
              label="Option"
              defaultValue="Option"
              state={state}
              padded={padded}
              handle={draggable ? { 'aria-label': 'Move option' } : undefined}
            />,
          )
          const { box, grip } = parts(container)
          const c = classes(box)
          // The box: hugs, 8px corners, bg/secondary, clips.
          expect(c).toEqual(
            expect.arrayContaining([
              'flex',
              'w-fit',
              // Not in Figma: narrows to its container.
              'max-w-full',
              'min-w-0',
              'overflow-clip',
              `rounded-sm-${EDITABLE_ITEM_BOX.radius}`,
              `bg-${EDITABLE_ITEM_BOX.bg}`,
            ]),
          )
          if (padded) expect(c).toContain(`p-[${EDITABLE_ITEM_BOX.padding.padded}px]`)
          else expect(c.some((x) => /^p[xytrbl]?-/.test(x))).toBe(false)
          // Exactly the pinned state's stroke and shadow, nothing live.
          expect(c.filter((x) => x.startsWith('shadow-'))).toEqual([strokeClass(state)])
          expect(c.filter((x) => x.includes(':'))).toEqual([])
          expect(box.dataset.state).toBe(state)
          // The grip, only when draggable: a 24px light-w-hover Icon Button, 4px after the box.
          if (draggable) {
            expect(grip).not.toBeNull()
            expect(grip!.getAttribute('aria-label')).toBe('Move option')
            expect(classes(grip!)).toEqual(expect.arrayContaining(['h-[24px]', 'w-[24px]']))
            // Every class of that Icon Button, so its hover and press fill too.
            const { container: reference } = render(
              <IconButton
                variant={EDITABLE_ITEM_DRAG.handle.variant}
                size="sm"
                icon={null}
                aria-label="Reference"
              />,
            )
            expect(classes(grip!)).toEqual(
              expect.arrayContaining(classes(reference.querySelector('button')!)),
            )
            const fill = ICON_BUTTON_FIGMA['light-w-hover']
            expect(classes(grip!)).toEqual(
              expect.arrayContaining([
                `hover:bg-${fill.hover.bg}`,
                `active:bg-${fill.pressed.bg}`,
                `text-${EDITABLE_ITEM_DRAG.handle.token}`,
                'rounded-[6px]',
              ]),
            )
            const icon = grip!.querySelector('[style*="mask"]') as HTMLElement
            expect(maskOf(icon)).toBe(`url(/dashboard/icons/${EDITABLE_ITEM_DRAG.handle.icon}.svg)`)
            expect(icon.style.width).toBe(`${EDITABLE_ITEM_DRAG.handle.iconSize}px`)
            const wrap = box.parentElement as HTMLElement
            expect(classes(wrap)).toEqual(
              expect.arrayContaining([
                'flex',
                'w-fit',
                'items-center',
                `gap-[${EDITABLE_ITEM_DRAG.gap}px]`,
              ]),
            )
            expect(wrap.lastElementChild).toBe(grip)
          } else {
            expect(grip).toBeNull()
          }
        })
      }
    }
  }

  for (const padded of [true, false]) {
    it(`Disabled/Next, With Padding=${padded ? 'Yes' : 'no'}: the Add Option row`, () => {
      const { container } = render(<EditableItemAdd padded={padded} />)
      const button = container.querySelector('button')!
      const c = classes(button)
      expect(button.getAttribute('type')).toBe('button')
      expect(button.textContent).toBe('Add Option')
      expect(c).toEqual(
        expect.arrayContaining([
          'w-fit',
          `rounded-sm-${EDITABLE_ITEM_BOX.radius}`,
          'bg-bg-secondary',
        ]),
      )
      if (padded) expect(c).toContain('p-[4px]')
      else expect(c.some((x) => /^p[xytrbl]?-/.test(x))).toBe(false)
      // Rest's stroke, no hover or editing look.
      expect(c.filter((x) => x.startsWith('shadow-'))).toEqual([strokeClass('next')])
      expect(c.filter((x) => /^(hover|focus-within|active):/.test(x))).toEqual([])
      // The control and label at 30%.
      const row = button.firstElementChild as HTMLElement
      expect(classes(row)).toContain('opacity-30')
      // No grip on Next.
      expect(EDITABLE_ITEM_DRAG.onNext).toBe(false)
      expect(container.querySelectorAll('button')).toHaveLength(1)
    })
  }

  it('Next shows the control unselected, as Figma’s swap-Disabled does', () => {
    const { container } = render(<EditableItemAdd />)
    const radio = container.querySelector('input[type="radio"]') as HTMLInputElement
    expect(radio.checked).toBe(false)
  })

  it('defaults to Figma’s: Radio Button, selected, With Padding, no grip', () => {
    const { container } = render(<EditableItem label="Option" defaultValue="Option" />)
    const { box, glyph, grip } = parts(container)
    expect(classes(box)).toContain('p-[4px]')
    expect((glyph.querySelector('input') as HTMLInputElement).type).toBe('radio')
    expect((glyph.querySelector('input') as HTMLInputElement).checked).toBe(true)
    expect(grip).toBeNull()
  })
})

describe('Editable-items: live states and motion', () => {
  it('Hover under the pointer, Active while editing (it wins), 50ms Ease in and Ease out', () => {
    const { container } = render(<EditableItem label="Option" defaultValue="Option" />)
    const c = classes(parts(container).box)
    const hover = strokeClass('hover').replace('shadow-', 'hover:not-focus-within:shadow-')
    const active = strokeClass('active').replace('shadow-', 'focus-within:shadow-')
    expect(c).toEqual(
      expect.arrayContaining([
        strokeClass('rest'),
        hover,
        active,
        'transition-shadow',
        `duration-[${EDITABLE_ITEM_MOTION.toActive.ms}ms]`,
        // Back to Rest with Ease out; into Hover and Active with Ease in.
        'ease-figma-out',
        'hover:ease-figma-in',
        'focus-within:ease-figma-in',
        'motion-reduce:transition-none',
      ]),
    )
    expect(EDITABLE_ITEM_MOTION.toRest.ms).toBe(EDITABLE_ITEM_MOTION.toActive.ms)
    // Nothing else changes: no outline, ring, scale or fill on any state.
    expect(c.filter((x) => /(outline|ring|scale|bg-)/.test(x) && x.includes(':'))).toEqual([])
  })

  it('the label field: named, hugs its text, no outline', () => {
    const { container } = render(
      <EditableItem label="Option 2" value="" placeholder="2nd Option" onChange={() => {}} />,
    )
    const { input } = parts(container)
    expect(input.getAttribute('aria-label')).toBe('Option 2')
    expect(input.getAttribute('size')).toBe(String('2nd Option'.length))
    expect(classes(input)).toEqual(
      expect.arrayContaining([
        '[field-sizing:content]',
        'outline-none',
        'bg-transparent',
        'placeholder:text-text-tertiary',
      ]),
    )
  })
})

describe('Editable-items: the controls the swap takes', () => {
  for (const control of CONTROLS) {
    const spec = EDITABLE_ITEM_CONTROLS[control]
    it(`${spec.figma}: row ${spec.height}px, label ${spec.font} in ${spec.text}`, () => {
      const { container } = render(
        <EditableItem label="Option" control={control} defaultValue="1st Option" />,
      )
      const { row, glyph, input } = parts(container)
      const r = classes(row)
      expect(r).toContain(`h-[${spec.height}px]`)
      if (spec.gap) expect(r).toContain(`gap-[${spec.gap}px]`)
      else expect(r.some((x) => x.startsWith('gap-'))).toBe(false)
      if (spec.paddingX) expect(r).toContain(`px-[${spec.paddingX}px]`)
      else expect(r.some((x) => /^p[xl]?-/.test(x))).toBe(false)
      // The label: the swap's style, colour and side padding.
      const l = classes(input)
      const style = { 13.8: 'text-body-m', 14: 'text-body-l', 13: 'text-body-s' }[spec.fontSize]
      expect(l).toEqual(
        expect.arrayContaining([
          style,
          'font-regular',
          `text-${spec.text}`,
          `px-[${spec.labelPaddingX}px]`,
        ]),
      )
      // The glyph is shown, not used.
      expect(glyph).not.toBeNull()
      expect(classes(glyph)).toContain('pointer-events-none')
      const field = glyph.querySelector('input')
      if (control === 'dropdown') {
        expect(field).toBeNull()
        const chevron = glyph.querySelector('[style]') as HTMLElement
        expect(maskOf(chevron)).toBe(`url(/dashboard/icons/${DROPDOWN_ITEM.icon.name}.svg)`)
      } else {
        expect(field!.getAttribute('tabindex')).toBe('-1')
        expect(field!.checked).toBe(spec.checked)
        expect(field!.type).toBe(control === 'radio' ? 'radio' : 'checkbox')
      }
    })

    it(`${spec.figma}, Next: faded ${spec.disabledGlyphOpacity ? 'twice' : 'once'}`, () => {
      const { container } = render(<EditableItemAdd control={control} />)
      const row = container.querySelector('button')!.firstElementChild as HTMLElement
      expect(classes(row)).toContain(`h-[${spec.height}px]`)
      expect(classes(row)).toContain('opacity-30')
      const glyph = row.querySelector('[data-part="glyph"]') as HTMLElement
      expect(classes(glyph).includes('opacity-30')).toBe(Boolean(spec.disabledGlyphOpacity))
      const label = row.lastElementChild as HTMLElement
      expect(classes(label)).toEqual(
        expect.arrayContaining(['text-trim-cap', 'whitespace-nowrap', `text-${spec.text}`]),
      )
    })
  }

  it('the checkboxes are Figma’s 15px and 18px, without the hover area', () => {
    for (const [control, size] of [
      ['checkbox', 15],
      ['checkbox-large', 18],
    ] as const) {
      const { container, unmount } = render(<EditableItem label="x" control={control} />)
      const sized = Array.from(container.querySelectorAll('[class]')).find((el) =>
        classes(el).includes(`size-[${size}px]`),
      )
      expect(sized).toBeDefined()
      // Hoverable = No: none of the checkbox's hover areas (28, 21px).
      expect(container.querySelector('[class*="size-[28px]"], [class*="size-[21px]"]')).toBeNull()
      unmount()
    }
  })

  it('the radio is Figma’s 13.8px one: a 24px area, a 16px circle', () => {
    const { container } = render(<EditableItem label="x" />)
    expect(container.querySelector('[class*="size-[24px]"]')).not.toBeNull()
    expect(container.querySelector('[class*="size-[16px]"]')).not.toBeNull()
  })
})

describe('Dropdown item', () => {
  for (const disabled of [false, true]) {
    it(`Disabled = ${disabled ? 'Yes' : 'no'}`, () => {
      const { container } = render(<DropdownItem disabled={disabled}>Text</DropdownItem>)
      const item = container.firstElementChild as HTMLElement
      const [glyph, label] = Array.from(item.children) as [HTMLElement, HTMLElement]
      expect(classes(item)).toEqual(
        expect.arrayContaining(['inline-flex', `h-[${DROPDOWN_ITEM.area}px]`, 'items-center']),
      )
      expect(classes(glyph)).toEqual(
        expect.arrayContaining([
          `size-[${DROPDOWN_ITEM.area}px]`,
          `text-${DROPDOWN_ITEM.icon.token}`,
        ]),
      )
      const chevron = glyph.firstElementChild as HTMLElement
      expect(maskOf(chevron)).toBe(`url(/dashboard/icons/${DROPDOWN_ITEM.icon.name}.svg)`)
      expect(chevron.style.width).toBe(`${DROPDOWN_ITEM.icon.size}px`)
      expect(classes(label)).toEqual(
        expect.arrayContaining([
          'text-body-s',
          'font-regular',
          `text-${DROPDOWN_ITEM.text}`,
          `px-[${DROPDOWN_ITEM.labelPaddingX}px]`,
          'text-trim-cap',
          'whitespace-nowrap',
        ]),
      )
      expect(label.textContent).toBe('Text')
      // Disabled: the item at 30%, the chevron's square at 30% again.
      expect(classes(item).includes('opacity-30')).toBe(disabled)
      expect(classes(glyph).includes('opacity-30')).toBe(disabled)
      expect(item.getAttribute('aria-disabled')).toBe(disabled ? 'true' : null)
      // No hover, no motion, nothing Figma lacks.
      for (const el of [item, glyph, label]) {
        expect(
          classes(el).filter((x) => x.includes(':') || /^(transition|duration|ease)/.test(x)),
        ).toEqual([])
      }
    })
  }
})

describe('Editable-items tokens', () => {
  for (const token of Object.keys(EDITABLE_ITEM_COLOURS)) {
    it(`${token} exists, with a --color-* utility`, () => {
      expect(tokens).toContain(`--${token}:`)
      expect(globals).toContain(`--color-${token}:`)
    })
  }

  it('the Hover shadow is general shadow/x-small', () => {
    expect(EDITABLE_ITEM_STATES.hover.shadow).toBe('shadow-slots-xsmall')
    expect(tokens + globals).toContain('--shadow-slots-xsmall:')
  })
})

describe('Editable-items: any element in the swap', () => {
  const icon = <span data-testid="custom" className="size-[20px]" />

  it('shows it as given, in front of the label, which takes the Radio Button’s style', () => {
    const { container, getByTestId } = render(
      <EditableItem label="Phone" control={icon} defaultValue="Phone" />,
    )
    const { row, input } = parts(container)
    const glyph = row.querySelector('[data-part="glyph"]') as HTMLElement
    expect(glyph.contains(getByTestId('custom'))).toBe(true)
    expect(row.firstElementChild).toBe(glyph)
    // Left as it is: not made inert, so it can be used.
    expect(glyph.hasAttribute('inert')).toBe(false)
    expect(classes(glyph)).not.toContain('pointer-events-none')
    // The row hugs it: no fixed height, gap or padding from a preset.
    expect(classes(row).filter((x) => /^(h|gap|p[xl]?)-/.test(x))).toEqual([])
    const radio = EDITABLE_ITEM_CONTROLS.radio
    expect(classes(input)).toEqual(
      expect.arrayContaining([
        'text-body-m',
        `text-${radio.text}`,
        `px-[${radio.labelPaddingX}px]`,
      ]),
    )
    // No radio or checkbox of its own.
    expect(container.querySelector('input[type="radio"], input[type="checkbox"]')).toBeNull()
  })

  it('in the Add Option row, fades with the row and can’t be clicked (the row is a button)', () => {
    const { container, getByTestId } = render(
      <EditableItemAdd control={icon}>Add type</EditableItemAdd>,
    )
    const button = container.querySelector('button')!
    const row = button.firstElementChild as HTMLElement
    const glyph = row.querySelector('[data-part="glyph"]') as HTMLElement
    expect(glyph.contains(getByTestId('custom'))).toBe(true)
    expect(glyph.hasAttribute('inert')).toBe(true)
    expect(classes(glyph)).toContain('pointer-events-none')
    expect(classes(row)).toContain('opacity-30')
    expect(classes(row.lastElementChild!)).toContain('text-body-m')
    expect(button.textContent).toBe('Add type')
  })

  it('keeps the box, states and grip', () => {
    const { container } = render(
      <EditableItem
        label="Phone"
        control={icon}
        defaultValue="Phone"
        state="hover"
        handle={{ 'aria-label': 'Move Phone' }}
      />,
    )
    const { box, grip } = parts(container)
    expect(classes(box)).toContain('p-[4px]')
    expect(classes(box).filter((x) => x.startsWith('shadow-'))).toEqual([strokeClass('hover')])
    expect(grip?.getAttribute('aria-label')).toBe('Move Phone')
  })
})
