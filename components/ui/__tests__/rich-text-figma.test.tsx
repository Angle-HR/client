import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { RichTextField } from '../rich-text-input/rich-text-field'
import { RichTextInput } from '../rich-text-input/rich-text-input'
import {
  RICH_TEXT_BLOCKS,
  RICH_TEXT_GRIP,
  RICH_TEXT_INPUT_FIGMA,
  RICH_TEXT_LAYOUT,
} from '../rich-text-input/rich-text.figma'
import { TextareaField } from '../textarea/textarea-field'
import { TEXTAREA_STATES, TEXTAREA_TOOLBAR } from '../textarea/textarea.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)
const editor = () => screen.getByRole('textbox')
const field = () => editor().closest('.group\\/textarea')!
const DOC =
  '<h2>Job Creation Record</h2><p>Job ID: JOB-1</p><h2>Role Details</h2><ol><li>Title</li></ol>'

describe('RichTextField matches Figma (1023:43159)', () => {
  it(`the text area's frame and toolbar, with no ${500}px cap and "${RICH_TEXT_LAYOUT.placeholder}"`, () => {
    render(<RichTextField aria-label="Notes" />)
    const c = classes(field())
    expect(c).toEqual(
      expect.arrayContaining([
        'p-[11px]',
        'gap-[12px]',
        'rounded-sm-8',
        `min-h-[${RICH_TEXT_LAYOUT.minHeight}px]`,
      ]),
    )
    expect(c).not.toContain('max-h-[500px]')
    expect(editor()).toHaveAttribute('aria-placeholder', RICH_TEXT_LAYOUT.placeholder)
    const toolbar = screen.getByRole('group', { name: 'Formatting' })
    expect(
      [...toolbar.querySelectorAll('button')].map((b) => b.getAttribute('aria-label')),
    ).toEqual(TEXTAREA_TOOLBAR.items.map((i) => i.label))
  })

  it(`text box ${RICH_TEXT_LAYOUT.textBox.paddingTop}px above and ${RICH_TEXT_LAYOUT.textBox.paddingBottom}px below the blocks`, () => {
    render(<RichTextField aria-label="Notes" />)
    expect(classes(editor())).toEqual(
      expect.arrayContaining(['pt-[4px]', 'pb-[12px]', 'min-h-[25px]']),
    )
  })

  it(`blocks: ${RICH_TEXT_BLOCKS.paragraph.style} paragraphs (8px above, 16px below the cap) and ${RICH_TEXT_BLOCKS.heading.style} headings, 8px in`, () => {
    render(<RichTextField aria-label="Notes" defaultValue={DOC} />)
    const c = classes(editor())
    expect(c).toEqual(
      expect.arrayContaining([
        'md:text-body-m',
        `leading-${RICH_TEXT_BLOCKS.paragraph.lineHeight}`,
        `[&>*]:px-[${RICH_TEXT_BLOCKS.paragraph.padding.x}px]`,
        // 5.5px of the 21px line sits above the cap and below the baseline.
        '[&>*]:pt-[2.5px]',
        '[&>*]:pb-[10.5px]',
        '[&>:is(h1,h2,h3,h4,h5,h6)]:text-body-xl',
        `[&>:is(h1,h2,h3,h4,h5,h6)]:leading-${RICH_TEXT_BLOCKS.heading.lineHeight}`,
        '[&>:is(h1,h2,h3,h4,h5,h6)]:font-medium',
        // The cap is centred in a 20px box: 12.2px into the block, 5.9px into the line.
        '[&>:is(h1,h2,h3,h4,h5,h6):first-child]:pt-[6.3px]',
        '[&>:is(h1,h2,h3,h4,h5,h6)]:pt-[14.3px]',
        '[&>:is(h1,h2,h3,h4,h5,h6)]:pb-[5.7px]',
        `[&>:is(ol,ul)]:pl-[${RICH_TEXT_BLOCKS.paragraph.padding.x + RICH_TEXT_BLOCKS.list.indent}px]`,
      ]),
    )
  })

  it(`the text is ${RICH_TEXT_BLOCKS.colour} in every state but disabled`, () => {
    for (const state of ['filled', 'focus', 'error'] as const) {
      const { unmount } = render(
        <RichTextField aria-label="Notes" state={state} defaultValue={DOC} />,
      )
      expect(classes(editor())).toContain(`text-${RICH_TEXT_BLOCKS.colour}`)
      unmount()
    }
    render(<RichTextField aria-label="Notes" disabled defaultValue={DOC} />)
    expect(classes(editor())).toContain(`text-${TEXTAREA_STATES.disabled.text}`)
  })

  it('every text area state: the same fill and border', () => {
    const { rerender } = render(<RichTextField aria-label="Notes" />)
    expect(classes(field())).toContain(`bg-${TEXTAREA_STATES.placeholder.bg}`)
    rerender(<RichTextField aria-label="Notes" aria-invalid defaultValue={DOC} />)
    expect(classes(field())).toContain(`border-${TEXTAREA_STATES.error.border}`)
    rerender(<RichTextField aria-label="Notes" disabled />)
    expect(classes(field())).toContain(`bg-${TEXTAREA_STATES.disabled.bg}`)
    expect(classes(field()).some((x) => /^opacity-/.test(x))).toBe(false)
  })

  it(`the block under the pointer gets a ${RICH_TEXT_GRIP.button.size} ${RICH_TEXT_GRIP.button.variant} ${RICH_TEXT_GRIP.icon} grip at the field's left edge`, () => {
    const { container } = render(<RichTextField aria-label="Notes" defaultValue={DOC} />)
    expect(container.querySelector('[data-block-grip]')).toBeNull()
    fireEvent.pointerMove(editor().querySelector('p')!)
    const grip = container.querySelector('[data-block-grip]')!
    expect(classes(grip)).toEqual(expect.arrayContaining(['absolute!', 'left-0', 'h-[24px]']))
    expect(grip.innerHTML).toContain(RICH_TEXT_GRIP.icon)
    expect(grip).toHaveAttribute('aria-hidden', 'true')
    fireEvent.pointerLeave(field())
    expect(container.querySelector('[data-block-grip]')).toBeNull()
  })

  it('Alt+Shift+↓ moves the block at the cursor down, and reports the new HTML', () => {
    const onChange = vi.fn()
    render(<RichTextField aria-label="Notes" defaultValue={DOC} onChange={onChange} />)
    const first = editor().querySelector('h2')!
    document.getSelection()!.collapse(first.firstChild!, 2)
    fireEvent.keyDown(editor(), { key: 'ArrowDown', altKey: true, shiftKey: true })
    expect(editor().firstElementChild!.tagName).toBe('P')
    expect(editor().children[1]).toBe(first)
    expect(onChange).toHaveBeenLastCalledWith(editor().innerHTML)
  })

  it('pasting keeps the formatting the editor can show and drops the rest (paste-html.test.ts)', () => {
    const exec = vi.fn()
    document.execCommand = exec
    render(<RichTextField aria-label="Notes" />)
    fireEvent.paste(editor(), {
      clipboardData: {
        getData: (type: string) =>
          type === 'text/html'
            ? '<h4 style="color:red">Role</h4><div class="x"><b>Bold</b> <a href="#">link</a><img src="x"></div><ul><li>One</li></ul><script>x</script>'
            : 'plain',
      },
    })
    expect(exec).toHaveBeenCalledWith(
      'insertHTML',
      false,
      '<h3>Role</h3><p><b>Bold</b> link</p><ul><li>One</li></ul>',
    )
  })

  it(`the placeholder and the cursor start where the first paragraph's text goes, ${RICH_TEXT_BLOCKS.paragraph.padding.x}px in`, () => {
    const x = RICH_TEXT_BLOCKS.paragraph.padding.x
    render(<RichTextField aria-label="Notes" placeholder="Write" />)
    const placeholder = screen.getByText('Write')
    expect(placeholder).toHaveAttribute('aria-hidden', 'true')
    // Body/S (13/19.5) on the Body M (13.8/21) baseline: the paragraph's line
    // starts 6.5px down (4px + 2.5px), Body/S's baseline sits 1.04px higher in its line.
    expect(classes(placeholder)).toEqual(
      expect.arrayContaining([
        `px-[${x}px]`,
        'md:pt-[7.54px]',
        'md:text-body-s',
        'md:leading-[19.5px]',
      ]),
    )
    expect(classes(placeholder)).not.toContain('-mt-[1px]')
    // An editor with no block yet puts the cursor on that same line.
    expect(classes(editor())).toEqual(
      expect.arrayContaining([
        `[&:not(:has(>:not(br)))]:px-[${x}px]`,
        '[&:not(:has(>:not(br)))]:pt-[6.5px]',
        '[&:not(:has(>:not(br)))]:pb-[9.5px]',
      ]),
    )
  })

  it('a plain text area with a toolbar keeps its placeholder flush, where its text goes', () => {
    render(<TextareaField aria-label="Notes" placeholder="Write" showToolbar />)
    expect(classes(screen.getByText('Write'))).toContain('-mt-[1px]')
    expect(classes(editor()).some((c) => c.startsWith('[&:not(:has('))).toBe(false)
  })

  it('an emptied editor reports an empty value', () => {
    const onChange = vi.fn()
    render(<RichTextField aria-label="Notes" defaultValue="<p>x</p>" onChange={onChange} />)
    editor().innerHTML = '<p><br></p>'
    fireEvent.input(editor())
    expect(onChange).toHaveBeenLastCalledWith('')
  })

  it('the colour token is mapped in globals.css', () => {
    expect(globals).toContain(`--color-${RICH_TEXT_BLOCKS.colour}:`)
  })
})

describe('RichTextInput matches Figma (1053:47768)', () => {
  it(`label, field (toolbar on) and an un-inset helper ${RICH_TEXT_INPUT_FIGMA.gap}px apart; the label names the field`, () => {
    const { container } = render(
      <RichTextInput label="Description" helperText="Clear and specific wins" />,
    )
    expect(classes(container.firstElementChild!)).toContain(`gap-[${RICH_TEXT_INPUT_FIGMA.gap}px]`)
    expect(editor()).toHaveAccessibleName('Description')
    expect(editor()).toHaveAccessibleDescription('Clear and specific wins')
    expect(screen.getByRole('group', { name: 'Formatting' })).toBeInTheDocument()
    const helper = screen.getByText('Clear and specific wins').closest('[id]')!
    expect(classes(helper)).not.toContain('pl-[3px]')
  })

  it('error: the field turns pink, the message is announced, the helper stays grey', () => {
    render(<RichTextInput label="Description" errorText="Add a description" />)
    expect(classes(field())).toContain(`bg-${TEXTAREA_STATES.error.bg}`)
    expect(editor()).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent('Add a description')
    expect(classes(screen.getByText('Add a description').closest('[id]')!)).not.toContain(
      'text-text-error',
    )
  })

  it('a toolbar action sits in the top right; a name submits the HTML', () => {
    const { container } = render(
      <form>
        <RichTextInput
          label="Description"
          name="description"
          value="<p>Hi</p>"
          toolbarAction={<button type="button">Generate</button>}
        />
      </form>,
    )
    expect(
      screen.getByRole('button', { name: 'Generate' }).closest('[data-textarea-action]'),
    ).not.toBeNull()
    expect(container.querySelector('input[type=hidden][name=description]')).toHaveValue('<p>Hi</p>')
  })
})
