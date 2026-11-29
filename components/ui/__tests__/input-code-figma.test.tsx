import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Button } from '../button/button'
import { CodeField } from '../input-code/code-field'
import { InputCode } from '../input-code/input-code'
import {
  CODE_FIELD_LAYOUT,
  CODE_FIELD_MOTION,
  CODE_FIELD_STATES,
  CODE_FIELD_TOOLBAR,
  CODE_SYNTAX,
  INPUT_CODE_FIGMA,
  type CodeFieldState,
} from '../input-code/input-code.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)
const box = () => screen.getByRole('textbox')
const field = () => box().closest('[data-language]')!
const JSON_SAMPLE = '{\n  "job_id": "JOB-1",\n  "status": "open"\n}'

describe('CodeField matches Figma (997:24057)', () => {
  it(`${CODE_FIELD_LAYOUT.padding}px padding (− border), ${CODE_FIELD_LAYOUT.gap}px gap, ${CODE_FIELD_LAYOUT.radius}px corners, parts on the right`, () => {
    render(<CodeField aria-label="Code" />)
    expect(classes(field())).toEqual(
      expect.arrayContaining([
        'border',
        `p-[${CODE_FIELD_LAYOUT.padding - 1}px]`,
        `gap-[${CODE_FIELD_LAYOUT.gap}px]`,
        `rounded-sm-${CODE_FIELD_LAYOUT.radius}`,
        'items-end',
        'flex-col',
      ]),
    )
    expect(classes(field()).some((x) => /^opacity-/.test(x))).toBe(false)
  })

  it(`${CODE_FIELD_LAYOUT.text.family} ${CODE_FIELD_LAYOUT.text.fontSize}/${CODE_FIELD_LAYOUT.text.lineHeight}, "${CODE_FIELD_LAYOUT.placeholder}" when empty`, () => {
    render(<CodeField aria-label="Code" />)
    expect(classes(box())).toEqual(
      expect.arrayContaining([
        'font-mono',
        `md:text-[${CODE_FIELD_LAYOUT.text.fontSize}px]`,
        `leading-[${CODE_FIELD_LAYOUT.text.lineHeight}px]`,
      ]),
    )
    expect(box()).toHaveAttribute('placeholder', CODE_FIELD_LAYOUT.placeholder)
  })

  it(`tool bar: a ${CODE_FIELD_TOOLBAR.button.size} ${CODE_FIELD_TOOLBAR.button.variant} "${CODE_FIELD_TOOLBAR.label}" button with a ${CODE_FIELD_TOOLBAR.suffixIcon}, first`, () => {
    const onLanguageClick = vi.fn()
    render(<CodeField aria-label="Code" onLanguageClick={onLanguageClick} />)
    const button = screen.getByRole('button', { name: CODE_FIELD_TOOLBAR.label })
    expect(classes(button)).toContain('h-[24px]')
    expect(button.innerHTML).toContain(CODE_FIELD_TOOLBAR.suffixIcon)
    expect(field().firstElementChild).toBe(button)
    fireEvent.click(button)
    expect(onLanguageClick).toHaveBeenCalled()
  })

  it('the tool bar can be hidden; the secondary action sits under the code', () => {
    render(
      <CodeField
        aria-label="Code"
        showToolbar={false}
        secondaryAction={
          <Button variant="tertiary" accent="blue" size="sm">
            Generate
          </Button>
        }
      />,
    )
    expect(screen.queryByRole('button', { name: 'JSON' })).toBeNull()
    // Right after the code (the scrollbar and resize handle are overlays).
    expect(box().parentElement!.parentElement!.nextElementSibling).toBe(
      screen.getByRole('button', { name: 'Generate' }),
    )
  })

  const CASES: [CodeFieldState, Record<string, unknown>][] = [
    ['placeholder', {}],
    ['hover', { state: 'hover' }],
    ['focus', { state: 'focus', defaultValue: JSON_SAMPLE }],
    ['selected', { state: 'selected', defaultValue: JSON_SAMPLE }],
    ['filled', { defaultValue: JSON_SAMPLE }],
    ['error', { invalid: true, defaultValue: JSON_SAMPLE }],
    ['disabled', { disabled: true }],
  ]
  for (const [state, props] of CASES) {
    const spec = CODE_FIELD_STATES[state]
    it(`${state}: ${spec.bg}, ${spec.border}, placeholder ${spec.placeholder}`, () => {
      render(<CodeField aria-label="Code" {...props} />)
      const c = classes(field())
      expect(c).toContain(`bg-${spec.bg}`)
      expect(c).toContain(`border-${spec.border}`)
      expect(classes(box())).toContain(`placeholder:text-${spec.placeholder}`)
      expect(c.some((x) => /^(ring|shadow|opacity)-/.test(x))).toBe(false)
    })
  }

  it('selected: the text box takes the highlight; selecting text uses it too', () => {
    render(<CodeField aria-label="Code" state="selected" defaultValue={JSON_SAMPLE} />)
    const textBox = field().querySelector('[data-slot="text-box"]')!
    expect(classes(textBox)).toContain(`before:bg-${CODE_FIELD_STATES.selected.highlight}`)
    expect(classes(box())).toContain(`selection:bg-${CODE_FIELD_STATES.selected.highlight}`)
  })

  it(`JSON: string values in ${CODE_SYNTAX.value}, keys and punctuation in ${CODE_SYNTAX.other}`, () => {
    render(<CodeField aria-label="Code" defaultValue={JSON_SAMPLE} />)
    const pre = field().querySelector('pre')!
    expect(classes(pre)).toContain(`text-${CODE_SYNTAX.other}`)
    const green = [...pre.querySelectorAll('span')].map((s) => s.textContent)
    expect(green).toEqual(['"JOB-1"', '"open"'])
    for (const s of pre.querySelectorAll('span'))
      expect(classes(s)).toContain(`text-${CODE_SYNTAX.value}`)
  })

  it('other languages and disabled code are not highlighted', () => {
    const { rerender } = render(
      <CodeField aria-label="Code" language="yaml" defaultValue={'a: "b"'} />,
    )
    expect(field().querySelectorAll('pre span')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'YAML' })).toBeInTheDocument()
    rerender(<CodeField aria-label="Code" disabled defaultValue={JSON_SAMPLE} />)
    expect(field().querySelectorAll('pre span')).toHaveLength(0)
  })

  it('the highlighted copy follows typing; the textarea text is clear', () => {
    render(<CodeField aria-label="Code" />)
    fireEvent.change(box(), { target: { value: '{"a": "b"}' } })
    expect(field().querySelector('pre')).toHaveTextContent('{"a": "b"}')
    expect(classes(box())).toContain('text-transparent')
  })

  it(`hover only when empty: ${CODE_FIELD_MOTION.duration}ms, ${CODE_FIELD_MOTION.hoverIn} in, ${CODE_FIELD_MOTION.out} out`, () => {
    const { rerender } = render(<CodeField aria-label="Code" />)
    let c = classes(field())
    expect(c).toEqual(
      expect.arrayContaining([
        'hover:border-border-input-hover',
        `hover:${CODE_FIELD_MOTION.hoverIn}`,
        `duration-${CODE_FIELD_MOTION.duration}`,
        CODE_FIELD_MOTION.out,
        'focus-within:border-border-input-focus!',
      ]),
    )
    rerender(<CodeField aria-label="Code" value="{}" onChange={() => {}} />)
    c = classes(field())
    expect(c.some((x) => x.startsWith('hover:'))).toBe(false)
  })

  it(`the corner handle drags the field taller (never under ${CODE_FIELD_LAYOUT.restHeight}px), the code then scrolls; a double-click undoes it`, () => {
    const { container } = render(<CodeField aria-label="Code" defaultValue={JSON_SAMPLE} />)
    const handle = container.querySelector<HTMLElement>('[data-resize-handle]')!
    Object.assign(handle, { setPointerCapture: () => {}, hasPointerCapture: () => true })
    vi.spyOn(field(), 'getBoundingClientRect').mockReturnValue({ height: 154 } as DOMRect)
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(handle, { clientY: 200, pointerId: 1 })
    expect((field() as HTMLElement).style.height).toBe('254px')
    fireEvent.pointerMove(handle, { clientY: 0, pointerId: 1 })
    expect((field() as HTMLElement).style.height).toBe(`${CODE_FIELD_LAYOUT.restHeight}px`)
    const scroller = box().parentElement!.parentElement!
    expect(classes(scroller)).toEqual(
      expect.arrayContaining(['overflow-y-auto', 'min-h-0', 'flex-1']),
    )
    fireEvent.pointerUp(handle, { pointerId: 1 })
    expect((field() as HTMLElement).style.height).toBe(`${CODE_FIELD_LAYOUT.restHeight}px`)
    fireEvent.doubleClick(handle)
    expect((field() as HTMLElement).style.height).toBe('')
  })

  it('a disabled field has no resize handle', () => {
    const { container } = render(<CodeField aria-label="Code" disabled />)
    expect(container.querySelector('[data-resize-handle]')).toBeNull()
  })

  it('every state token is mapped in globals.css', () => {
    for (const s of Object.values(CODE_FIELD_STATES))
      for (const token of [s.bg, s.border, s.placeholder, s.highlight].filter(Boolean))
        expect(globals, token).toContain(`--color-${token}:`)
    for (const token of Object.values(CODE_SYNTAX)) expect(globals).toContain(`--color-${token}:`)
  })
})

describe('InputCode matches Figma (1053:47760)', () => {
  it(`label, field and an un-inset helper ${INPUT_CODE_FIGMA.gap}px apart; the label names the field`, () => {
    const { container } = render(<InputCode label="Payload" helperText="Valid JSON only" />)
    expect(classes(container.firstElementChild!)).toContain(`gap-[${INPUT_CODE_FIGMA.gap}px]`)
    expect(box()).toHaveAccessibleName('Payload')
    expect(box()).toHaveAccessibleDescription('Valid JSON only')
    const helper = screen.getByText('Valid JSON only').closest('[id]')!
    expect(classes(helper)).not.toContain('pl-[3px]')
  })

  it('error: the field turns pink and the message is announced, in the grey helper', () => {
    render(<InputCode label="Payload" errorText="Unexpected end of JSON" />)
    expect(classes(field())).toContain(`bg-${CODE_FIELD_STATES.error.bg}`)
    expect(box()).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent('Unexpected end of JSON')
    const helper = screen.getByText('Unexpected end of JSON').closest('[id]')!
    expect(classes(helper)).not.toContain('text-text-error')
  })

  it('no label: show the field alone and name it with aria-label', () => {
    render(<InputCode showLabel={false} aria-label="Payload" showHelper={false} helperText="x" />)
    expect(box()).toHaveAccessibleName('Payload')
    expect(screen.queryByText('x')).toBeNull()
  })

  it('required puts the asterisk on the label and required on the field', () => {
    render(<InputCode label="Payload" required />)
    expect(box()).toBeRequired()
  })
})
