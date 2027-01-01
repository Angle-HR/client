import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { CARD_SURFACE } from '@/components/jobs/jobs-board'
import { toLinks, type Applicant } from '@/lib/applications/api'
import { forAll, gen } from '@/lib/testing/property'

import { CandidateLinks } from '../candidate-links'
import { CandidatesBoard, boardOrder } from '../candidates-board'
import { CandidatesTable } from '../candidates-table'
import { STAGE_GLYPH } from '../stage-chip'

import type { PipelineStage } from '@/lib/applications/pipeline'

const stage = (id: string, kind: PipelineStage['kind'], name: string): PipelineStage =>
  ({ id, key: kind, name, kind, position: 0, count: 0, final: false }) as PipelineStage

const STAGES = [
  stage('s-applied', 'applied', 'Applied'),
  stage('s-short', 'shortlisted', 'Shortlisted'),
  stage('s-dq', 'disqualified', 'Disqualified'),
]

function applicant(id: string, name: string, stageId: string, extra: Partial<Applicant> = {}) {
  return {
    id,
    name,
    email: `${id}@example.test`,
    country: 'IE',
    source: 'direct',
    status: 'in_review',
    flagCount: 0,
    hasFiles: true,
    isNew: false,
    submittedAt: '2026-10-15T10:00:00Z',
    stageId,
    followed: false,
    noteCount: 0,
    tagIds: [],
    experience: '4 yrs',
    company: 'Northwind',
    links: [{ kind: 'website', url: 'https://amara.example.test' }],
    ...extra,
  } satisfies Applicant
}

const ROWS = [
  applicant('a1', 'Amara Okafor', 's-applied'),
  applicant('a2', 'Liam Chen', 's-short', {
    experience: '2 yrs',
    company: 'Contoso',
    links: [
      { kind: 'website', url: 'https://liam.example.test' },
      { kind: 'linkedin', url: 'https://linkedin.example.test/liam' },
      { kind: 'x', url: 'https://x.example.test/liam' },
    ],
  }),
  applicant('a3', 'Sofia Martinez', 's-short', { links: [] }),
]

describe('links from the list API', () => {
  it('keeps only web addresses, and every kind it returns is one the app draws', () => {
    const types = ['website', 'linkedin', 'github', 'x', 'twitter', 'mastodon', undefined]
    const urls = [
      'https://a.example.test',
      'http://b.example.test',
      'javascript:alert(1)',
      '',
      'ftp://c',
    ]
    forAll(
      gen.array(
        gen.tuple<[string | undefined, string]>(gen.oneOf(...types), gen.oneOf(...urls)),
        6,
      ),
      (pairs) => {
        const links = toLinks(pairs.map(([type, url]) => ({ type, url })))
        expect(links.length).toBeLessThanOrEqual(pairs.length)
        for (const link of links) {
          expect(link.url).toMatch(/^https?:\/\//)
          expect(['website', 'linkedin', 'github', 'x']).toContain(link.kind)
        }
      },
    )
  })

  it('reads twitter as X and an unknown kind as a website', () => {
    expect(
      toLinks([
        { type: 'twitter', url: 'https://x.example.test/a' },
        { type: 'mastodon', url: 'https://m.example.test/a' },
      ]).map((link) => link.kind),
    ).toEqual(['x', 'website'])
  })
})

// Figma Table/Link-item (9624:457426).
describe('Link cell', () => {
  it('shows one link as a named chip that opens in a new tab (Multi=No)', () => {
    render(<CandidateLinks name="Amara Okafor" links={ROWS[0]!.links} />)
    const link = screen.getByRole('link', { name: 'Website of Amara Okafor (opens in a new tab)' })
    expect(link).toHaveAttribute('href', 'https://amara.example.test')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
    expect(within(link).getByText('Website').className).not.toContain('sr-only')
  })

  it('shows two or more as icon-only chips 6px apart (Multi=Yes)', () => {
    render(<CandidateLinks name="Liam Chen" links={ROWS[1]!.links} />)
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
      'Website of Liam Chen (opens in a new tab)',
      'LinkedIn of Liam Chen (opens in a new tab)',
      'X of Liam Chen (opens in a new tab)',
    ])
    for (const link of links) expect(link.querySelector('.sr-only')).not.toBeNull()
    expect(links[0]!.parentElement!.className).toContain('gap-[6px]')
  })

  it('draws nothing without links', () => {
    const { container } = render(<CandidateLinks name="Sofia" links={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})

const tableProps = {
  stages: STAGES,
  selectedId: null,
  checked: new Set<string>(),
  onCheck: vi.fn(),
  onOpen: vi.fn(),
  onPick: vi.fn(),
  onToggleFollow: vi.fn(),
  onDownloadCv: vi.fn(),
  canDecide: true,
}

describe('Candidates table name marks, as in Figma 12607:517252', () => {
  const mark = (name: string) => screen.queryByRole('img', { name })

  // Figma Table/Candidates-Item, List, as updated in 12607:517252.
  it('shows New as the empty xSmall tag, then Starred and Following as 10px icons', () => {
    render(
      <CandidatesTable
        {...tableProps}
        starred={new Set(['a1'])}
        rows={[applicant('a1', 'Amara Okafor', 's-applied', { isNew: true, followed: true })]}
      />,
    )
    const cell = screen.getByRole('button', { name: 'Amara Okafor' }).parentElement!
    expect(cell).toHaveClass('gap-[4px]')
    const tag = within(cell).getByText('New').parentElement!
    expect(tag).toHaveClass('bg-bg-tags-empty', 'text-text-tags-empty', 'rounded-xs-4')
    expect(within(cell).getByText('New')).toHaveClass('px-[4px]', 'py-[3px]', 'text-caption-m')
    expect(tag.querySelector('rect')?.getAttribute('stroke-dasharray')).toBe('2 2')

    const marks = [...cell.querySelectorAll('[role=img]')]
    expect(marks.map((node) => node.getAttribute('aria-label'))).toEqual(['Starred', 'Following'])
    // The tag comes first, straight after the name.
    expect(tag.compareDocumentPosition(marks[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(mark('Starred')).toHaveClass('text-text-tags-fuchsia')
    expect(mark('Following')).toHaveClass('text-text-tags-blue')
    for (const [label, file] of [
      ['Starred', 'star-solid'],
      ['Following', 'user-check-solid'],
    ] as const) {
      const icon = mark(label)!.firstElementChild as HTMLElement
      expect(icon.getAttribute('style')).toContain(`/dashboard/icons/${file}.svg`)
      expect(icon.style.width).toBe('10px')
    }
  })

  it('draws no star for a candidate someone else starred: stars are per person', () => {
    render(
      <CandidatesTable
        {...tableProps}
        starred={new Set(['other'])}
        rows={[applicant('a1', 'Amara Okafor', 's-applied')]}
      />,
    )
    expect(mark('Starred')).toBeNull()
  })

  it('shows neither when the candidate is seen and not followed, and no New pill', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} />)
    expect(mark('Starred')).toBeNull()
    expect(mark('Following')).toBeNull()
    expect(screen.queryByText('New')).toBeNull()
  })

  it('leaves tags out of the row, as Figma’s list row has none', () => {
    render(
      <CandidatesTable
        {...tableProps}
        rows={[applicant('a1', 'Amara Okafor', 's-applied', { tagIds: ['t1', 't2', 't3'] })]}
      />,
    )
    const cell = screen.getByRole('button', { name: 'Amara Okafor' }).parentElement!
    expect(cell.textContent).toBe('Amara Okafor')
  })
})

describe('Candidates table fills every Figma column', () => {
  it('shows experience, company and links in their columns', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} />)
    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent)
    const row = screen.getAllByRole('row')[1]!
    const cells = within(row).getAllByRole('cell')
    const at = (label: string) => cells[headers.indexOf(label)]!
    expect(at('Experience')).toHaveTextContent('4 yrs')
    expect(at('Company')).toHaveTextContent('Northwind')
    expect(within(at('Link')).getByRole('link', { name: /Website of Amara/ })).toBeInTheDocument()
  })

  it('opening a link does not open the candidate', () => {
    const onOpen = vi.fn()
    render(<CandidatesTable {...tableProps} rows={ROWS} onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('link', { name: /Website of Amara/ }))
    expect(onOpen).not.toHaveBeenCalled()
  })
})

function renderBoard(overrides: Partial<Parameters<typeof CandidatesBoard>[0]> = {}) {
  const props = {
    rows: ROWS,
    stages: STAGES,
    selectedId: null,
    onOpen: vi.fn(),
    onMove: vi.fn(),
    canDecide: true,
    ...overrides,
  }
  render(<CandidatesBoard {...props} />)
  return props
}

const column = (name: string) => screen.getByRole('region', { name })
const card = (name: string) => screen.getByRole('article', { name })
// A column's title sits in the board's title row; the column points to it.
const title = (name: string) =>
  document.getElementById(column(name).getAttribute('aria-describedby') ?? '')!

// Figma Table/Candidates-Title (9616:457301) and Table/Candidates-Item, List
// (9598:455262): "Candidate" and the names start 32 and 33px in; the row's
// checkbox shows only on hover or when ticked, and a ticked row is blue.
describe('Candidates table lead cells, as in Figma', () => {
  const lead = (row: HTMLElement) => within(row).getAllByRole('cell')[0]!
  const control = (row: HTMLElement) =>
    within(row).getByRole('checkbox').closest('span.inline-flex') as HTMLElement

  // Figma Table/Candidates-Title 9616:457301: its checkbox is at 0% opacity.
  it('has no checkbox in the header without select-all: a 17px blank flush, then "Candidate" 4px on (33px in all), as a row', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} />)
    const header = screen.getAllByRole('row')[0]!
    expect(within(header).queryByRole('checkbox')).toBeNull()
    const first = within(header).getAllByRole('columnheader')[0]!
    expect(first).toHaveTextContent('Candidate')
    // Figma's title has the box 2px in; flush lines it up with the rows' boxes.
    expect(first).toHaveClass('gap-[4px]', 'pr-[2px]')
    expect(first.className).not.toContain('px-[2px]')
    const blank = first.firstElementChild as HTMLElement
    expect(blank).toHaveClass('size-[17px]')
    expect(blank.getAttribute('aria-hidden')).toBe('true')
    // A line under it only, 32px, 12px in each side.
    expect(header).toHaveClass('h-[32px]', 'px-[12px]')
    // The line is over the row, so the pinned cell covers it to the bottom.
    expect(header).not.toHaveClass('border-b')
    expect(header.parentElement).toHaveClass('after:h-px', 'after:bg-border-transparent-light')
    // The first column's edge stops at that line, so the two don't cross.
    expect(first.lastElementChild).toHaveClass('w-px', 'bottom-px')
    expect(first).toHaveClass('after:shadow-none!')
    expect(header.className).not.toContain('border-y')
  })

  it('a row is 40px, 12px in, the 11px checkbox then the name 4px on, with no padding round the box', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} />)
    const row = screen.getAllByRole('row')[1]!
    expect(row).toHaveClass('h-[40px]', 'px-[12px]', 'gap-[2px]')
    expect(row.className).not.toContain('px-[16px]')
    expect(lead(row)).toHaveClass('gap-[4px]')
    const box = control(row)
    expect(box.parentElement).toBe(lead(row))
    expect(box.className).not.toContain('px-[3px]')
    expect(box.querySelector('.size-\\[11px\\]')).not.toBeNull()
    expect(box.nextElementSibling).toHaveTextContent('Amara Okafor')
  })

  it('at rest the checkbox is there but clear, and shows on hover or keyboard focus', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} />)
    const box = control(screen.getAllByRole('row')[1]!)
    expect(box).toHaveClass(
      'opacity-0',
      'group-hover/table-row:opacity-100',
      'has-focus-visible:opacity-100',
    )
    expect(screen.getAllByRole('row')[1]!).toHaveClass('hover:bg-bg-transparent-light')
  })

  it('a ticked row is blue with its box shown; the other rows keep theirs clear', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} checked={new Set(['a2'])} />)
    const [, amara, liam] = screen.getAllByRole('row') as HTMLElement[]
    expect(liam!.getAttribute('aria-selected')).toBe('true')
    expect(liam).toHaveClass('bg-bg-transparent-blue-accent-lighter')
    expect(control(liam!)).toHaveClass('opacity-100')
    expect(control(liam!)).not.toHaveClass('opacity-0')
    expect(amara!.getAttribute('aria-selected')).toBe('false')
    expect(amara!.className).not.toContain('blue-accent')
    expect(control(amara!)).toHaveClass('opacity-0')
  })

  it('the row open in the panel keeps the hover fill and is marked current, not ticked', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} selectedId="a1" />)
    const [, amara, liam] = screen.getAllByRole('row') as HTMLElement[]
    expect(amara!.getAttribute('aria-current')).toBe('true')
    expect(amara!.getAttribute('aria-selected')).toBe('false')
    expect(amara!.className).toMatch(/(^| )bg-bg-transparent-light( |$)/)
    expect(amara!.className).not.toContain('blue-accent')
    expect(control(amara!)).toHaveClass('opacity-0')
    expect(liam!.getAttribute('aria-current')).toBeNull()
  })

  it('a ticked open row is just ticked', () => {
    render(
      <CandidatesTable {...tableProps} rows={ROWS} selectedId="a1" checked={new Set(['a1'])} />,
    )
    const amara = screen.getAllByRole('row')[1]!
    expect(amara).toHaveClass('bg-bg-transparent-blue-accent-lighter')
    expect(amara.className).not.toMatch(/(^| )bg-bg-transparent-light( |$)/)
  })

  it('Shift-click on a row or its name ticks the run instead of opening it', () => {
    const onCheck = vi.fn()
    const onOpen = vi.fn()
    render(<CandidatesTable {...tableProps} rows={ROWS} onCheck={onCheck} onOpen={onOpen} />)
    fireEvent.click(within(screen.getAllByRole('row')[3]!).getAllByRole('cell')[2]!, {
      shiftKey: true,
    })
    expect(onCheck).toHaveBeenLastCalledWith('a3', { range: true })
    fireEvent.click(screen.getByRole('button', { name: 'Liam Chen' }), { shiftKey: true })
    expect(onCheck).toHaveBeenLastCalledWith('a2', { range: true })
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('Shift-click on a checkbox ticks the run too; a plain click ticks it alone', () => {
    const onCheck = vi.fn()
    render(<CandidatesTable {...tableProps} rows={ROWS} onCheck={onCheck} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Sofia Martinez' }), {
      shiftKey: true,
    })
    expect(onCheck).toHaveBeenLastCalledWith('a3', { range: true })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Amara Okafor' }))
    expect(onCheck).toHaveBeenLastCalledWith('a1', { range: false })
  })

  it('Shift on a press does not stretch the page’s text selection', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} />)
    expect(fireEvent.mouseDown(screen.getAllByRole('row')[1]!, { shiftKey: true })).toBe(false)
    expect(fireEvent.mouseDown(screen.getAllByRole('row')[1]!)).toBe(true)
  })

  it('ticking a box does not open the candidate; the name and the row do', () => {
    const onCheck = vi.fn()
    const onOpen = vi.fn()
    render(<CandidatesTable {...tableProps} rows={ROWS} onCheck={onCheck} onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Liam Chen' }))
    expect(onCheck).toHaveBeenCalledWith('a2', { range: false })
    expect(onOpen).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Liam Chen' }))
    expect(onOpen).toHaveBeenLastCalledWith('a2')
    fireEvent.click(within(screen.getAllByRole('row')[3]!).getAllByRole('cell')[2]!)
    expect(onOpen).toHaveBeenLastCalledWith('a3')
  })
})

describe('Candidates table: right-click', () => {
  it('opens the row’s ··· menu at the pointer in place of the browser’s', () => {
    const onOpen = vi.fn()
    render(<CandidatesTable {...tableProps} rows={ROWS} onOpen={onOpen} />)
    const cell = within(screen.getAllByRole('row')[2]!).getAllByRole('cell')[2]!
    expect(fireEvent.contextMenu(cell, { clientX: 300, clientY: 200 })).toBe(false)
    const menu = screen.getByRole('listbox', { name: /^Actions for/ })
    expect(within(menu).getByRole('option', { name: /View candidate/ })).toBeInTheDocument()
    // Floating places the menu's box at the pointer.
    const placed = menu.closest<HTMLElement>('.fixed')!
    expect(placed.style.left).toBe('300px')
    expect(placed.style.top).toBe('200px')
    expect(onOpen).not.toHaveBeenCalled()
    fireEvent.click(within(menu).getByRole('option', { name: /View candidate/ }))
    expect(onOpen).toHaveBeenCalledWith('a2')
  })

  it('leaves the browser’s menu on a link, so it can be copied or opened', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} />)
    const link = within(screen.getAllByRole('row')[1]!).getByRole('link')
    expect(fireEvent.contextMenu(link)).toBe(true)
    expect(screen.queryByRole('listbox')).toBeNull()
  })
})

describe('Candidates grid view', () => {
  it('marks a new candidate with the list’s empty xSmall New tag, 4px after the name', () => {
    renderBoard({ rows: [applicant('a1', 'Amara Okafor', 's-applied', { isNew: true })] })
    const heading = screen.getByRole('heading', { name: /Amara Okafor/ })
    expect(heading).toHaveClass('gap-[4px]')
    const tag = within(heading).getByText('New').parentElement!
    expect(tag).toHaveClass('bg-bg-tags-empty', 'text-text-tags-empty', 'rounded-xs-4')
    expect(tag.querySelector('rect')?.getAttribute('stroke-dasharray')).toBe('2 2')
    expect(heading.innerHTML).not.toContain('bg-avatar-blue')
  })

  it('has one column per stage, in pipeline order, each with its count', () => {
    renderBoard()
    expect(
      screen.getAllByRole('region').map((section) => section.getAttribute('aria-label')),
    ).toEqual(['Applied', 'Shortlisted', 'Disqualified'])
    expect(title('Shortlisted')).toHaveTextContent('Shortlisted·2')
    expect(title('Disqualified')).toHaveTextContent('Disqualified·0')
  })

  it('marks each column with its stage glyph from Figma Chips/job-stage', () => {
    renderBoard()
    for (const s of STAGES) {
      const header = title(s.name)
      const tint = STAGE_GLYPH[s.kind].tint
      expect(header.querySelector(`.bg-bg-avatar-${tint}`)).not.toBeNull()
    }
  })

  it('puts every candidate in their stage column, and only there', () => {
    renderBoard()
    for (const row of ROWS) {
      const home = STAGES.find((s) => s.id === row.stageId)!
      expect(within(column(home.name)).getByRole('article', { name: row.name })).toBeInTheDocument()
      for (const other of STAGES.filter((s) => s.id !== row.stageId)) {
        expect(within(column(other.name)).queryByRole('article', { name: row.name })).toBeNull()
      }
    }
  })

  it('draws the card from the jobs board: company and experience, location, links, date', () => {
    renderBoard()
    const amara = card('Amara Okafor')
    expect(amara).toHaveTextContent('Northwind · 4 yrs')
    expect(amara).toHaveTextContent('Ireland')
    expect(within(amara).getByRole('link', { name: /Website of Amara/ })).toBeInTheDocument()
    expect(within(amara).getByLabelText('Applied 15 Oct 2026')).toBeInTheDocument()
    expect(amara.className).toContain('rounded-lg-10')
  })

  it('opens a candidate from their card, but not from a link on it', () => {
    const { onOpen } = renderBoard()
    fireEvent.click(within(card('Amara Okafor')).getByRole('link'))
    expect(onOpen).not.toHaveBeenCalled()
    fireEvent.click(card('Amara Okafor'))
    expect(onOpen).toHaveBeenCalledWith('a1')
  })

  it('Shift-click picks a run instead of opening the card, and ⌘-click the card alone', () => {
    const { onOpen, onCheck } = renderBoard({ onCheck: vi.fn() })
    fireEvent.click(card('Amara Okafor'), { shiftKey: true })
    expect(onCheck).toHaveBeenCalledWith('a1', { range: true })
    fireEvent.click(card('Amara Okafor'), { metaKey: true })
    expect(onCheck).toHaveBeenLastCalledWith('a1', { range: false })
    expect(onOpen).not.toHaveBeenCalled()
    // Shift on the name, the card's button, picks too.
    fireEvent.click(within(card('Liam Chen')).getByRole('button', { name: 'Liam Chen' }), {
      shiftKey: true,
    })
    expect(onCheck).toHaveBeenLastCalledWith('a2', { range: true })
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('Shift-click on a picked card runs too, so a run can shrink', () => {
    const { onCheck } = renderBoard({ onCheck: vi.fn(), checked: new Set(['a1']) })
    fireEvent.click(card('Sofia Martinez'), { shiftKey: true })
    expect(onCheck).toHaveBeenLastCalledWith('a3', { range: true })
    fireEvent.click(card('Amara Okafor, selected'), { shiftKey: true })
    expect(onCheck).toHaveBeenLastCalledWith('a1', { range: true })
  })

  it('draws a picked card as Selected and names it so', () => {
    renderBoard({ onCheck: vi.fn(), checked: new Set(['a3']) })
    expect(card('Sofia Martinez, selected').className).toContain('blue-alpha-5')
    expect(card('Liam Chen').className).not.toContain('blue-alpha-5')
  })

  it('Shift on a press does not stretch the page\u2019s text selection', () => {
    renderBoard({ onCheck: vi.fn() })
    expect(fireEvent.mouseDown(card('Amara Okafor'), { shiftKey: true })).toBe(false)
    expect(fireEvent.mouseDown(card('Amara Okafor'))).toBe(true)
  })

  it('runs go down each column, then on to the next', () => {
    expect(boardOrder(ROWS, STAGES)).toEqual(['a1', 'a2', 'a3'])
    expect(boardOrder(ROWS, [STAGES[1]!, STAGES[0]!])).toEqual(['a2', 'a3', 'a1'])
  })

  it('shows the open candidate as Figma\u2019s Selected card', () => {
    renderBoard({ selectedId: 'a2' })
    expect(card('Liam Chen').className).toContain('blue-alpha-5')
    expect(card('Amara Okafor').className).not.toContain('blue-alpha-5')
  })

  // jsdom does no layout, so the hit test is told what is under the pointer.
  let under: Element | null = null
  Object.defineProperty(document, 'elementsFromPoint', {
    configurable: true,
    value: () => (under ? [under] : []),
  })

  function hold(from: HTMLElement, over: HTMLElement): void {
    fireEvent.pointerDown(from, {
      button: 0,
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 10,
      clientY: 10,
    })
    moveOver(over)
  }
  function moveOver(over: HTMLElement | null): void {
    under = over
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 60, clientY: 40 })
  }
  function drag(from: HTMLElement, to: HTMLElement): void {
    hold(from, to)
    fireEvent.pointerUp(window, { pointerId: 1 })
  }

  it('moves a card dropped on another stage, through the Move to path', () => {
    const { onMove } = renderBoard()
    drag(card('Amara Okafor'), column('Shortlisted'))
    expect(onMove).toHaveBeenCalledWith(ROWS[0], STAGES[1])
  })

  it('does nothing when a card is dropped back on its own stage', () => {
    const { onMove } = renderBoard()
    drag(card('Liam Chen'), column('Shortlisted'))
    expect(onMove).not.toHaveBeenCalled()
  })

  it('lets only someone who may move candidates drag them', () => {
    const { onMove } = renderBoard({ canDecide: false })
    expect(card('Amara Okafor')).not.toHaveAttribute('data-board-card')
    drag(card('Amara Okafor'), column('Shortlisted'))
    expect(document.querySelector('[data-board-lifted]')).toBeNull()
    expect(onMove).not.toHaveBeenCalled()
  })

  it('takes a card dropped on a column title too', () => {
    const { onMove } = renderBoard()
    drag(card('Amara Okafor'), title('Disqualified'))
    expect(onMove).toHaveBeenCalledWith(ROWS[0], STAGES[2])
  })

  it('lifts the card as the jobs board does: the placeholder left behind, the veil on the stage held over', () => {
    renderBoard()
    hold(card('Amara Okafor'), column('Shortlisted'))
    expect(card('Amara Okafor').className).toContain('bg-transparent-medium')
    const copy = document.querySelector<HTMLElement>('[data-board-lifted]')!
    for (const token of CARD_SURFACE.lifted.split(' '))
      expect(copy.firstElementChild).toHaveClass(token)
    // The label sits in a row placed over the part of the column on screen.
    expect(
      within(column('Shortlisted'))
        .getByText('Ordered by date applied')
        .closest('.bg-bg-transparent-inverted-strong'),
    ).not.toBeNull()
    fireEvent.pointerUp(window, { pointerId: 1 })
  })

  it('keeps a stage lit while the card moves from its title down into its column', () => {
    renderBoard()
    hold(card('Amara Okafor'), title('Shortlisted'))
    expect(title('Shortlisted')).toHaveClass('bg-bg-transparent-light')
    expect(column('Shortlisted')).toHaveClass('bg-bg-transparent-light')
    moveOver(column('Shortlisted'))
    expect(title('Shortlisted')).toHaveClass('bg-bg-transparent-light')
    expect(column('Shortlisted')).toHaveClass('bg-bg-transparent-light')
    moveOver(column('Applied'))
    expect(column('Shortlisted')).toHaveClass('bg-bg-transparent-lighter')
    expect(title('Shortlisted')).toHaveClass('bg-bg-transparent-lighter')
    fireEvent.pointerUp(window, { pointerId: 1 })
  })
})

// Not in Figma (the user's call, 19 Dec): the titles pin under the toolbar.
describe('Candidates grid column titles while scrolling', () => {
  function rowsOf() {
    const titles = title('Applied').parentElement!.parentElement!
    const columns = column('Applied').parentElement!.parentElement!
    return { titles, columns }
  }

  it('pin under the toolbar, on the card background, outside the sideways scroller', () => {
    renderBoard({ stickyTop: 101.5 })
    const { titles, columns } = rowsOf()
    expect(titles.className).toMatch(/\bsticky\b/)
    expect(titles.style.top).toBe('101.5px')
    expect(titles.className).toContain('bg-bg-secondary')
    expect(titles.contains(columns)).toBe(false)
    expect(columns.className).toContain('overflow-x-auto')
    // Pinned or not, the title and its column still read as one column.
    expect(title('Applied').className).toContain('rounded-t-xs-4')
    expect(column('Applied').className).toContain('rounded-b-xs-4')
    expect(column('Applied').className).not.toMatch(/\bp-\[|\bpt-\[/)
  })

  it('scroll sideways with the columns, whichever is scrolled', () => {
    renderBoard()
    const { titles, columns } = rowsOf()
    fireEvent.wheel(columns, { deltaX: 120 })
    columns.scrollLeft = 120
    fireEvent.scroll(columns)
    expect(titles.scrollLeft).toBe(120)
    fireEvent.wheel(titles, { deltaX: -80 })
    titles.scrollLeft = 40
    fireEvent.scroll(titles)
    expect(columns.scrollLeft).toBe(40)
  })

  it('tied to the columns in CSS where the browser can, a swipe on the titles moves the columns', () => {
    renderBoard()
    const { titles, columns } = rowsOf()
    expect(titles.parentElement).toHaveClass('linked-scroll')
    expect(titles).toHaveClass('linked-scroll-head')
    expect(titles.firstElementChild).toHaveClass('linked-scroll-row')
    expect(columns).toHaveClass('linked-scroll-content')

    // Clipped by the CSS, so it isn't a scroller and can't take the swipe itself.
    titles.style.overflowX = 'clip'
    expect(fireEvent.wheel(titles, { deltaX: 90, deltaY: 4 })).toBe(false)
    expect(columns.scrollLeft).toBe(90)
    // Up and down is the page's.
    expect(fireEvent.wheel(titles, { deltaX: 4, deltaY: 90 })).toBe(true)
    expect(columns.scrollLeft).toBe(90)
    fireEvent.touchStart(titles, { touches: [{ clientX: 200 }] })
    fireEvent.touchMove(titles, { touches: [{ clientX: 170 }] })
    expect(columns.scrollLeft).toBe(120)
  })

  it('don’t pull the columns back when the title row’s scroll arrives a frame late', () => {
    renderBoard()
    const { titles, columns } = rowsOf()
    fireEvent.wheel(columns, { deltaX: 120 })
    columns.scrollLeft = 120
    fireEvent.scroll(columns)
    // The columns move on before the title row's own scroll event comes in.
    columns.scrollLeft = 200
    fireEvent.scroll(titles)
    expect(columns.scrollLeft).toBe(200)
    fireEvent.scroll(columns)
    expect(titles.scrollLeft).toBe(200)
  })

  it('keep in step on the same frame while a held card scrolls the columns by itself', () => {
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', () => {})
    try {
      renderBoard()
      const { titles, columns } = rowsOf()
      columns.setAttribute('style', 'overflow-x: auto')
      Object.defineProperties(columns, {
        scrollWidth: { configurable: true, get: () => 3000 },
        clientWidth: { configurable: true, get: () => 1000 },
      })
      columns.getBoundingClientRect = () =>
        ({ left: 0, right: 1000, top: 0, bottom: 600, width: 1000, height: 600 }) as DOMRect
      fireEvent.pointerDown(card('Amara Okafor'), {
        button: 0,
        pointerId: 1,
        pointerType: 'mouse',
        clientX: 500,
        clientY: 300,
      })
      fireEvent.pointerMove(window, { pointerId: 1, clientX: 995, clientY: 300 })
      for (let time = 1000; time <= 1500; time += 16) {
        const due = frames.splice(0)
        act(() => {
          for (const frame of due) frame(time)
        })
        // No scroll event yet: the titles followed in the same frame.
        expect(titles.scrollLeft).toBe(columns.scrollLeft)
      }
      expect(columns.scrollLeft).toBeGreaterThan(200)
    } finally {
      fireEvent.pointerUp(window, { pointerId: 1 })
      vi.unstubAllGlobals()
    }
  })

  it('let a drag that scrolls the columns lead too', () => {
    renderBoard()
    const { titles, columns } = rowsOf()
    fireEvent.wheel(titles, { deltaX: 40 })
    fireEvent.pointerDown(card('Amara Okafor'), { button: 0, pointerId: 1, pointerType: 'mouse' })
    fireEvent.pointerUp(window, { pointerId: 1 })
    columns.scrollLeft = 90
    fireEvent.scroll(columns)
    expect(titles.scrollLeft).toBe(90)
  })
})
