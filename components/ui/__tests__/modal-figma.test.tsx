// Modal against Figma (modal.figma.ts). Figma has no Modal component; these are
// the values its ~200 modal frames share, e.g. "Move to draft" (7964:213223).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DeleteJobsModal } from '@/components/jobs/job-modals'

import { Modal, ModalActions, type ModalGap, type ModalPadding } from '../modal/modal'
import {
  MODAL_ACTIONS,
  MODAL_CARD,
  MODAL_CLOSE,
  MODAL_MOTION,
  MODAL_SCRIM,
  MODAL_SHELL,
  MODAL_TITLE,
  MODAL_WIDTHS,
} from '../modal/modal.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const modalSource = readFileSync(join(process.cwd(), 'components/ui/modal/modal.tsx'), 'utf8')
const classes = (el: Element | null) =>
  (el?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

function renderModal(props: Partial<React.ComponentProps<typeof Modal>> = {}) {
  render(
    <Modal open title="Move to draft" onClose={() => {}} {...props}>
      <p>Body</p>
      <ModalActions>
        <button type="button">Cancel</button>
        <button type="button">Confirm</button>
      </ModalActions>
    </Modal>,
  )
  const dialog = screen.getByRole('dialog')
  const [titleBar, card] = Array.from(dialog.children)
  const heading = screen.getByRole('heading', { level: 2 })
  return { dialog, titleBar: titleBar!, card: card!, heading }
}

describe('Modal matches Figma (7964:213223 and the other modal frames)', () => {
  it(`shell: ${MODAL_SHELL.bg}, ${MODAL_SHELL.radius}px corners, ${MODAL_SHELL.inset}px under the card, no stroke or shadow`, () => {
    const { dialog } = renderModal()
    const c = classes(dialog)
    expect(c).toEqual(
      expect.arrayContaining([
        `bg-${MODAL_SHELL.bg}`,
        `rounded-lg-${MODAL_SHELL.radius}`,
        `pb-[${MODAL_SHELL.inset}px]`,
        'outline-none',
      ]),
    )
    expect(c.some((x) => /^(border|shadow|ring|opacity)/.test(x))).toBe(false)
    // Kept out on purpose: Figma clips the shell, code doesn't (dropdowns).
    expect(c).not.toContain('overflow-hidden')
  })

  it(`width: 400 by default, and each of Figma's widths (${MODAL_WIDTHS.join(', ')})`, () => {
    const { unmount: unmountDefault } = render(
      <Modal open title="default" onClose={() => {}}>
        <p />
      </Modal>,
    )
    expect(classes(screen.getByRole('dialog'))).toContain('w-[400px]')
    unmountDefault()
    for (const width of MODAL_WIDTHS) {
      const { unmount } = render(
        <Modal open title={`w${width}`} width={width} onClose={() => {}}>
          <p />
        </Modal>,
      )
      expect(classes(screen.getByRole('dialog'))).toContain(`w-[${width}px]`)
      unmount()
    }
  })

  it(`title bar: ${MODAL_SHELL.titleBar}px, title in Body/S Medium trimmed to cap height, ${MODAL_TITLE.gap}px after the icon`, () => {
    const { titleBar, heading } = renderModal({ icon: <i data-testid="icon" /> })
    expect(classes(titleBar)).toEqual(
      // At least 42px: a title too long for one line wraps and the bar grows (not in Figma).
      expect.arrayContaining([
        `min-h-[${MODAL_SHELL.titleBar}px]`,
        'items-center',
        'justify-between',
      ]),
    )
    expect(classes(heading)).toEqual(
      expect.arrayContaining([
        'flex',
        'items-start',
        'py-[12px]',
        `gap-[${MODAL_TITLE.gap}px]`,
        'text-body-s',
        'font-medium',
      ]),
    )
    // The icon comes first, then the trimmed text.
    expect(heading.firstElementChild).toBe(screen.getByTestId('icon'))
    const text = heading.lastElementChild!
    expect(text.textContent).toBe('Move to draft')
    expect(classes(text)).toEqual(
      expect.arrayContaining([
        'text-trim-cap-lines',
        '[overflow-wrap:anywhere]',
        // Beside the 14px icon, the capitals centre on it.
        'pt-[calc((14px-0.727em)/2)]',
      ]),
    )
    expect(globals).toContain('text-trim-cap-lines')
  })

  for (const [accent, { colour, paddingX }] of Object.entries(MODAL_TITLE.accents)) {
    it(`${accent} title: ${colour}, ${paddingX}px each side`, () => {
      const { heading } = renderModal({ titleAccent: accent as 'default' | 'red' | 'blue' })
      const c = classes(heading)
      expect(c).toEqual(expect.arrayContaining([`text-${colour}`, `px-[${paddingX}px]`]))
      // Exactly one text colour on the title.
      expect(c.filter((x) => x.startsWith('text-text-'))).toEqual([`text-${colour}`])
      expect(tokens).toContain(`--${colour}:`)
      expect(globals).toContain(`--color-${colour}:`)
    })
  }

  it(`close: a ${MODAL_CLOSE.width}px frame (${MODAL_CLOSE.paddingX}px each side) round the ${MODAL_CLOSE.size}px ${MODAL_CLOSE.variant} Icon Button with the 14px ${MODAL_CLOSE.icon}`, () => {
    renderModal()
    const close = screen.getByRole('button', { name: 'Close' })
    expect(classes(close)).toEqual(
      expect.arrayContaining([
        `h-[${MODAL_CLOSE.size}px]`,
        `w-[${MODAL_CLOSE.size}px]`,
        'bg-bg-btn-default-tet-rest',
        'text-text-secondary',
      ]),
    )
    // 10 + 24 + 10 = 44.
    expect(MODAL_CLOSE.paddingX * 2 + MODAL_CLOSE.size).toBe(MODAL_CLOSE.width)
    expect(classes(close.parentElement)).toEqual(
      expect.arrayContaining([`px-[${MODAL_CLOSE.paddingX}px]`, 'h-full', 'items-center']),
    )
    const icon = close.querySelector('span[style]') as HTMLElement
    expect(icon.style.width).toBe('14px')
    // jsdom drops mask-image, so check the source names the icon.
    expect(modalSource).toContain(`/dashboard/icons/${MODAL_CLOSE.icon}.svg`)
  })

  it(`card: ${MODAL_CARD.bg}, ${MODAL_CARD.radius}px corners, ${MODAL_SHELL.inset}px in from the sides, padding ${MODAL_CARD.padding} and gap ${MODAL_CARD.gap} by default`, () => {
    const { card } = renderModal()
    const c = classes(card)
    expect(c).toEqual(
      expect.arrayContaining([
        `bg-${MODAL_CARD.bg}`,
        `rounded-lg-${MODAL_CARD.radius}`,
        `mx-[${MODAL_SHELL.inset}px]`,
        'flex',
        'flex-col',
        `p-[${MODAL_CARD.padding}px]`,
        `gap-[${MODAL_CARD.gap}px]`,
      ]),
    )
    expect(c.some((x) => /^(border|shadow|ring|opacity)/.test(x))).toBe(false)
    expect(globals).toContain(`--radius-lg-${MODAL_CARD.radius}:`)
    expect(globals).toContain(`--radius-lg-${MODAL_SHELL.radius}:`)
  })

  it(`card gaps (${MODAL_CARD.gaps.join(', ')}) and paddings (${MODAL_CARD.paddings.join(', ')}) from Figma`, () => {
    for (const gap of MODAL_CARD.gaps) {
      const { unmount } = render(
        <Modal open title="g" gap={gap as ModalGap} onClose={() => {}}>
          <p />
        </Modal>,
      )
      expect(classes(screen.getByRole('dialog').children[1]!)).toContain(`gap-[${gap}px]`)
      unmount()
    }
    for (const padding of MODAL_CARD.paddings) {
      const { unmount } = render(
        <Modal open title="p" padding={padding as ModalPadding} onClose={() => {}}>
          <p />
        </Modal>,
      )
      expect(classes(screen.getByRole('dialog').children[1]!)).toContain(`p-[${padding}px]`)
      unmount()
    }
  })

  it(`actions: ${MODAL_ACTIONS.paddingTop}px above, ${MODAL_ACTIONS.gap}px between buttons that share the width`, () => {
    const { card } = renderModal()
    const actions = card.lastElementChild!
    expect(classes(actions)).toEqual(
      expect.arrayContaining([
        'flex',
        `pt-[${MODAL_ACTIONS.paddingTop}px]`,
        `gap-[${MODAL_ACTIONS.gap}px]`,
        '*:flex-1',
      ]),
    )
  })

  it(`scrim: ${MODAL_SCRIM.colour}, ${MODAL_SCRIM.darkColour} in dark mode (not in Figma), no blur`, () => {
    renderModal()
    const scrim = document.querySelector('[aria-hidden="true"].fixed.inset-0')!
    const c = classes(scrim)
    expect(c).toContain(`bg-[${MODAL_SCRIM.colour}]`)
    expect(c).toContain(`dark:bg-[${MODAL_SCRIM.darkColour}]`)
    expect(c.some((x) => x.startsWith('backdrop-blur'))).toBe(false)
  })

  it('Figma has no motion: the shell and card carry no classes for it (it is in use-dialog-motion.ts)', () => {
    expect(MODAL_MOTION).toBeNull()
    const { dialog, card } = renderModal()
    for (const el of [dialog, card]) {
      expect(classes(el).some((x) => x.startsWith('animate-') || x.startsWith('transition'))).toBe(
        false,
      )
    }
  })

  it('the dialog is named by its title', () => {
    renderModal()
    expect(screen.getByRole('dialog', { name: 'Move to draft' })).toHaveAttribute(
      'aria-modal',
      'true',
    )
  })
})

describe('Modals in the app match their Figma frames', () => {
  it('Delete selection (8928:561264): red title and icon', () => {
    render(<DeleteJobsModal applicantCount={3} onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(classes(screen.getByRole('heading', { name: 'Delete selection' }))).toEqual(
      expect.arrayContaining(['text-text-error', 'px-[20px]']),
    )
  })

  it('Delete selection: the EEOC notice only when asked for (8928:561260, 8928:556220)', () => {
    const props = { applicantCount: 3, onConfirm: vi.fn(), onClose: vi.fn() }
    const view = render(<DeleteJobsModal {...props} />)
    expect(screen.queryByRole('note')).toBeNull()
    view.rerender(<DeleteJobsModal {...props} showRetentionNotice />)
    expect(screen.getByRole('note')).toHaveTextContent('US federal rules (EEOC recordkeeping)')
  })
})
