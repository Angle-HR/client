'use client'

import { Fragment, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Divider, Modal } from '@/components/ui'

/** Keys pressed together, e.g. ['Alt/⌥', 'J']. An `icon:` key is drawn with that design-system icon. */
type Chord = string[]

interface ShortcutRow {
  label: string
  /** Alternatives ("or") for the key column; null when the design shows a dash. */
  notTyping: Chord[] | null
  whileTyping: Chord[] | null
}

interface ShortcutSection {
  title: string
  rows: ShortcutRow[]
}

const CTRL = 'Ctrl / ⌘'

/** The rows of the Keyboard shortcuts dialog. The panel does them (candidate-panel.tsx). */
const SECTIONS: ReadonlyArray<ShortcutSection> = [
  {
    // Figma has J forward and K back; swapped (the user's call, 27 Dec).
    title: 'Navigating',
    rows: [
      {
        label: 'Next candidate',
        notTyping: [['K'], ['icon:arrow-right-solid']],
        whileTyping: [['Alt/⌥', 'K']],
      },
      {
        label: 'Previous candidate',
        notTyping: [['J'], ['icon:arrow-left-solid']],
        whileTyping: [['Alt/⌥', 'J']],
      },
    ],
  },
  {
    title: 'Actions',
    rows: [
      {
        label: 'Shortlist/Advance',
        notTyping: [['A']],
        whileTyping: [['Alt/⌥', 'A']],
      },
      {
        label: 'Disqualify',
        notTyping: [['D']],
        whileTyping: [['Esc', 'D']],
      },
      {
        label: 'Focus notes',
        notTyping: [['N']],
        whileTyping: null,
      },
      {
        label: 'Save notes',
        notTyping: null,
        whileTyping: [[CTRL, 'Enter']],
      },
      {
        label: 'Show shortcuts',
        notTyping: [[CTRL, '/']],
        whileTyping: [[CTRL, '/']],
      },
    ],
  },
]

/**
 * One key: Figma's 18px square grey avatar, filled from bg/secondary at the
 * top to bg/avatar/grey, with 2px beside the letters (11311:249753).
 */
function KeyChip({ label }: { label: string }): ReactElement {
  return (
    <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] bg-linear-to-b from-bg-secondary to-bg-avatar-grey px-[2px] font-sans text-caption-m font-medium whitespace-nowrap text-text-avatar-grey shadow-[inset_0_0_0_0.5px_var(--color-border-avatar-text)]">
      {label.startsWith('icon:') ? (
        <DashboardIcon name={label.slice(5)} size={13} />
      ) : (
        <span className="text-trim-cap">{label}</span>
      )}
    </kbd>
  )
}

const WORD = 'text-body-s text-trim-cap text-text-primary'

/** A cell's keys, 6px apart: "or" between alternatives, "+" between keys pressed together. */
function ChordList({ chords }: { chords: Chord[] | null }): ReactElement {
  return (
    <span className="flex w-[113px] shrink-0 items-center gap-[6px]">
      {chords ? (
        chords.map((chord, chordIndex) => (
          <Fragment key={chord.join('+')}>
            {chordIndex > 0 ? <span className={WORD}>or</span> : null}
            {chord.map((key, keyIndex) => (
              <Fragment key={key}>
                {keyIndex > 0 ? <span className={WORD}>+</span> : null}
                <KeyChip label={key} />
              </Fragment>
            ))}
          </Fragment>
        ))
      ) : (
        <span className={WORD}>-</span>
      )}
    </span>
  )
}

interface ShortcutsDialogProps {
  open: boolean
  onClose: () => void
}

/**
 * The Keyboard shortcuts dialog, opened by the panel's Shortcuts button and by
 * Ctrl/⌘ + /. The "Learn more about shortcuts" link has no destination designed
 * yet, so it is drawn inert.
 */
function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps): ReactElement {
  return (
    <Modal
      open={open}
      title="Keyboard shortcuts"
      onClose={onClose}
      width={500}
      gap={14}
      // Figma has 4px between the icon and this title; the Modal's own gap is 2.
      icon={
        <span className="mr-[2px] inline-flex">
          <DashboardIcon name="cmd-solid" size={14} />
        </span>
      }
    >
      {SECTIONS.map((section, sectionIndex) => (
        <div key={section.title} className="flex flex-col gap-[12px] py-[10px]">
          <div className="flex h-[9px] items-center gap-[10px] text-body-xs font-medium text-text-secondary *:text-trim-cap">
            <span className="flex-1">{section.title}</span>
            {/* Figma names the columns once, over the first section. */}
            {sectionIndex === 0 ? (
              <>
                <span className="w-[112px]">Not typing</span>
                <span className="-ml-[10px] w-[112px]">While typing</span>
              </>
            ) : null}
          </div>
          <div className="flex flex-col gap-[3px] py-[8px]">
            {section.rows.map((row, index) => (
              <Fragment key={row.label}>
                <div className="flex h-[24px] items-center gap-[6px]">
                  <span className={`flex-1 ${WORD}`}>{row.label}</span>
                  <span className="flex">
                    <ChordList chords={row.notTyping} />
                    <ChordList chords={row.whileTyping} />
                  </span>
                </div>
                {/* Figma: a line under each row, but not under the last of all. */}
                {sectionIndex < SECTIONS.length - 1 || index < section.rows.length - 1 ? (
                  <Divider width="hairline" padded className="[&_svg]:stroke-border-notification" />
                ) : null}
              </Fragment>
            ))}
          </div>
        </div>
      ))}
      <p className="flex h-[22px] items-center gap-[2px] self-start p-[6px] text-caption-s text-text-secondary">
        <span className="text-trim-cap">Learn more about shortcuts</span>
        <DashboardIcon name="arrow-top-right-on-square-solid" size={10} />
      </p>
    </Modal>
  )
}

export { ShortcutsDialog }
export type { ShortcutsDialogProps }
