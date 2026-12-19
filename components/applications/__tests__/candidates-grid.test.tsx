import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { toLinks, type Applicant } from '@/lib/applications/api'
import { forAll, gen } from '@/lib/testing/property'

import { CandidateLinks } from '../candidate-links'
import { CandidatesBoard } from '../candidates-board'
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
  tags: [],
  selectedId: null,
  checked: new Set<string>(),
  onCheck: vi.fn(),
  onOpen: vi.fn(),
  onPick: vi.fn(),
  onToggleFollow: vi.fn(),
  onDownloadCv: vi.fn(),
  canDecide: true,
}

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

  it('has no checkbox in the header: a 10px blank, 8px, then "Candidate", 2px in', () => {
    render(<CandidatesTable {...tableProps} rows={ROWS} />)
    const header = screen.getAllByRole('row')[0]!
    expect(within(header).queryByRole('checkbox')).toBeNull()
    const first = within(header).getAllByRole('columnheader')[0]!
    expect(first).toHaveTextContent('Candidate')
    expect(first).toHaveClass('gap-[8px]', 'px-[2px]')
    const blank = first.firstElementChild as HTMLElement
    expect(blank).toHaveClass('size-[10px]')
    expect(blank.getAttribute('aria-hidden')).toBe('true')
    // A line under it only, 32px, 12px in each side.
    expect(header).toHaveClass('h-[32px]', 'px-[12px]', 'border-b')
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
      'focus-within:opacity-100',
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

  it('ticking a box does not open the candidate; the name and the row do', () => {
    const onCheck = vi.fn()
    const onOpen = vi.fn()
    render(<CandidatesTable {...tableProps} rows={ROWS} onCheck={onCheck} onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Liam Chen' }))
    expect(onCheck).toHaveBeenCalledWith('a2', true)
    expect(onOpen).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Liam Chen' }))
    expect(onOpen).toHaveBeenLastCalledWith('a2')
    fireEvent.click(within(screen.getAllByRole('row')[3]!).getAllByRole('cell')[2]!)
    expect(onOpen).toHaveBeenLastCalledWith('a3')
  })
})

describe('Candidates grid view', () => {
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

  it('shows the open candidate as Figma\u2019s Selected card', () => {
    renderBoard({ selectedId: 'a2' })
    expect(card('Liam Chen').className).toContain('blue-alpha-5')
    expect(card('Amara Okafor').className).not.toContain('blue-alpha-5')
  })

  function drag(from: HTMLElement, to: HTMLElement, { drop = true } = {}): void {
    const data: Record<string, string> = {}
    const dataTransfer = {
      setData: (type: string, value: string) => (data[type] = value),
      getData: (type: string) => data[type] ?? '',
      effectAllowed: 'move',
      dropEffect: 'move',
    }
    vi.useFakeTimers()
    fireEvent.dragStart(from, { dataTransfer })
    act(() => vi.runAllTimers())
    vi.useRealTimers()
    fireEvent.dragOver(to, { dataTransfer })
    if (drop) fireEvent.drop(to, { dataTransfer })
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
    renderBoard({ canDecide: false })
    expect(card('Amara Okafor')).toHaveAttribute('draggable', 'false')
  })

  it('takes a card dropped on a column title too', () => {
    const { onMove } = renderBoard()
    drag(card('Amara Okafor'), title('Disqualified'))
    expect(onMove).toHaveBeenCalledWith(ROWS[0], STAGES[2])
  })

  // jsdom has no DragEvent, so a drag event can't be given relatedTarget when made.
  function leave(from: HTMLElement, to: HTMLElement): void {
    const event = createEvent.dragLeave(from)
    Object.defineProperty(event, 'relatedTarget', { value: to })
    fireEvent(from, event)
  }

  it('keeps a stage lit while the card moves from its title down into its column', () => {
    renderBoard()
    drag(card('Amara Okafor'), title('Shortlisted'), { drop: false })
    expect(title('Shortlisted')).toHaveClass('bg-bg-transparent-light')
    leave(title('Shortlisted'), column('Shortlisted'))
    expect(title('Shortlisted')).toHaveClass('bg-bg-transparent-light')
    expect(column('Shortlisted')).toHaveClass('bg-bg-transparent-light')
    leave(column('Shortlisted'), column('Applied'))
    expect(column('Shortlisted')).toHaveClass('bg-bg-transparent-lighter')
    expect(title('Shortlisted')).toHaveClass('bg-bg-transparent-lighter')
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
    columns.scrollLeft = 120
    fireEvent.scroll(columns)
    expect(titles.scrollLeft).toBe(120)
    titles.scrollLeft = 40
    fireEvent.scroll(titles)
    expect(columns.scrollLeft).toBe(40)
  })
})
