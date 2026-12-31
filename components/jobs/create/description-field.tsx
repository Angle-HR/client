'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, toAnchor } from '@/components/jobs/floating'
import { DescribeArt } from '@/components/jobs/job-art'
import {
  Button,
  ListItemDefault,
  ListItemWithIcon,
  Modal,
  ModalActions,
  RichTextInput,
} from '@/components/ui'
import { FloatingHeader, FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import {
  CONNECT_ERRORS,
  GENERATE_STEPS,
  IMPROVEMENTS,
  draftDescription,
  editSteps,
  improveDescription,
  lengthenDescription,
  mcpEndpoint,
  shortenDescription,
} from '@/lib/jobs/ai-description'

import type { AnchorRect } from '@/components/jobs/floating'
import type { JobToastState } from '@/components/jobs/job-toast'
import type { AiAccess, ConnectError } from '@/lib/jobs/ai-description'

/**
 * The job description editor and its AI drafting. Figma: "Adding description
 * with AI" (8973:610003 – 8973:612039) and "without AI" (8973:610142).
 *
 * "Generate" does what the person's access allows: explains that AI is not
 * available or needs an admin, offers the MCP connection, or drafts. Once a
 * draft exists the button becomes "Edit with AI" and opens the edits.
 */

interface DescriptionFieldProps {
  value: string
  onChange: (value: string) => void
  /** What the draft is written about. */
  title: string
  team: string
  workspace: string
  access: AiAccess
  onAccessChange: (access: AiAccess) => void
  /** Makes connecting fail in this way, so the error states can be reached. */
  connectError?: ConnectError
  onToast: (toast: Omit<JobToastState, 'id'>) => void
}

// How long each progress line takes. A real model would report these itself.
const STEP_MS = 900

type Menu =
  | { type: 'edits'; anchor: AnchorRect }
  | { type: 'improve'; anchor: AnchorRect }
  | { type: 'describe' }

interface Run {
  steps: string[]
  /** Index of the line being worked on. */
  current: number
  result: string
}

/** Under the trigger, right edges aligned, as the design hangs the AI menus. */
const underRight = (anchor: AnchorRect) => (size: { width: number }) => ({
  top: anchor.bottom + 1,
  left: Math.max(8, anchor.right - size.width),
})

function ProgressList({ run }: { run: Run }) {
  return (
    <div
      role="status"
      aria-label="Writing the description"
      className="absolute inset-x-px top-[16px] bottom-[16px] z-10 flex items-center justify-center rounded-sm-7 bg-bg-secondary"
    >
      <ul className="flex w-[317px] flex-col gap-[2px]">
        {run.steps.map((step, index) => {
          const done = index < run.current
          const active = index === run.current
          return (
            <li
              key={step}
              className="flex h-[29px] items-center gap-[4px] border-b border-border-transparent-light px-[8px]"
            >
              <span
                className={`inline-flex ${done ? 'text-green-5' : active ? 'animate-spin text-text-secondary' : 'text-text-tertiary'}`}
              >
                <DashboardIcon
                  name={
                    done
                      ? 'check-circle-solid'
                      : active
                        ? 'spinner-dual-solid'
                        : 'circle-empty-outline'
                  }
                  size={13}
                />
              </span>
              <span
                className={`min-w-0 flex-1 truncate text-body-xs leading-none ${done ? 'text-green-5' : active ? 'text-text-primary' : 'text-text-tertiary'}`}
              >
                {step}
              </span>
              <span className="text-caption-s leading-none text-text-tertiary">
                {done ? '100%' : active ? '50%' : '0%'}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

interface McpModalProps {
  endpoint: string
  onDone: () => void
  onClose: () => void
}

/** "Connect to the Open HR MCP server". Figma: 8973:610701. */
function McpModal({ endpoint, onDone, onClose }: McpModalProps) {
  return (
    <Modal
      open
      width={500}
      title="Connect to the Open HR MCP server"
      icon={<DashboardIcon name="sparkles-solid" size={14} />}
      onClose={onClose}
    >
      <p className="-my-[5px] text-body-s leading-19_5 font-medium text-text-secondary">
        Connect Claude, Codex, Kimi or any other MCP-compatible app. Copy the endpoint below and
        paste it into your AI app&apos;s MCP settings.
      </p>
      <div className="flex flex-col items-start gap-[16px]">
        <div className="flex h-[32px] w-full">
          <input
            readOnly
            value={endpoint}
            aria-label="MCP endpoint"
            onFocus={(event) => event.target.select()}
            className="min-w-0 flex-1 truncate rounded-l-sm-8 border border-border-input-disabled bg-bg-input-disabled px-[8px] text-body-m text-text-input-disabled outline-none"
          />
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(endpoint).catch(() => {})
            }}
            className="flex shrink-0 items-center gap-[8px] rounded-r-sm-8 border border-l-0 border-border-flow-btn-sec-rest bg-bg-flow-btn-sec-rest px-[10px] text-body-l font-medium text-text-flow-btn-secondary transition-colors hover:bg-bg-flow-btn-sec-hover"
          >
            Copy
            <DashboardIcon name="clipboard-document-solid" size={15} />
          </button>
        </div>
        <a
          href="/dashboard/help"
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-[22px] items-center gap-[2px] rounded-sm-6 px-[6px] text-body-xs leading-none text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
        >
          Learn how to connect your AI
          <DashboardIcon name="arrow-top-right-on-square-solid" size={10} />
        </a>
      </div>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Close
        </Button>
        <Button variant="primary" accent="blue" size="md" onClick={onDone}>
          Done
        </Button>
      </ModalActions>
    </Modal>
  )
}

const roundButton =
  'flex size-[20px] shrink-0 items-center justify-center rounded-full bg-bg-secondary text-text-secondary'

/**
 * "Describe what to improve": the side panel the designer has started and
 * marked as still being worked on (8973:611717). It is built as far as it is
 * drawn — header, mark and composer — and no further: nothing is sent, and the
 * attach and dictate buttons do nothing yet.
 */
function DescribePanel({ onClose }: { onClose: () => void }) {
  useDismiss(true, { outsidePress: false, onDismiss: onClose })

  if (typeof document === 'undefined') return null

  return createPortal(
    <aside
      aria-label="Describe what to improve"
      // Over the right of the content card: under its 44px header, to its foot,
      // inside the card's 0.5px line and rounded with its corner.
      className="fixed top-[49px] right-[5.5px] bottom-[5.5px] z-40 flex w-[350px] flex-col rounded-br-lg-10 border-l-[0.5px] border-border-transparent-medium bg-bg-secondary"
    >
      <div className="relative">
        <FloatingHeader title="Describe what to improve" navigation="back" onNavigate={onClose} />
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className={`absolute top-[7px] right-[8px] ${roundButton}`}
        >
          <DashboardIcon name="x-mark-outline" size={12} />
        </button>
      </div>
      {/* The mark sits at the centre of the whole panel, not of the space
          left above the composer. */}
      <div className="flex-1" />
      <span className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <DescribeArt />
      </span>
      <div className="mx-[8.5px] mb-[32px] flex flex-col gap-[10px] rounded-lg-10 bg-bg-primary px-[2px] pt-[2px] pb-[10px]">
        <textarea
          aria-label="Describe what to improve"
          className="h-[96px] w-full resize-none rounded-lg-10 bg-bg-secondary px-[14px] py-[12px] text-body-s leading-19_5 text-text-primary shadow-slots-xsmall outline-none"
        />
        <div className="flex items-center justify-between px-[15px]">
          <button type="button" aria-label="Attach" className={roundButton}>
            <DashboardIcon name="plus-outline" size={12} />
          </button>
          <span className="flex items-center gap-[8px]">
            <button type="button" aria-label="Dictate" className={roundButton}>
              <DashboardIcon name="microphone-outline" size={12} />
            </button>
            <button
              type="button"
              aria-label="Send"
              className="flex size-[20px] shrink-0 items-center justify-center rounded-full bg-text-primary text-bg-secondary"
            >
              <DashboardIcon name="arrow-up-outline" size={10} />
            </button>
          </span>
        </div>
      </div>
    </aside>,
    document.body,
  )
}

function DescriptionField({
  value,
  onChange,
  title,
  team,
  workspace,
  access,
  onAccessChange,
  connectError,
  onToast,
}: DescriptionFieldProps) {
  // True once AI has written what is in the editor, which is when edits apply.
  const [drafted, setDrafted] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [run, setRun] = useState<Run | null>(null)
  const latest = useRef({ onChange })
  useEffect(() => {
    latest.current = { onChange }
  })

  // Walk the progress list a line at a time, then hand over the result.
  useEffect(() => {
    if (!run) return
    const timer = window.setTimeout(() => {
      if (run.current + 1 < run.steps.length) {
        setRun({ ...run, current: run.current + 1 })
        return
      }
      latest.current.onChange(run.result)
      setDrafted(true)
      setRun(null)
    }, STEP_MS)
    return () => window.clearTimeout(timer)
  }, [run])

  const hasDraft = drafted && value.replace(/<[^>]*>/g, '').trim().length > 0

  function start(steps: string[], result: string) {
    setMenu(null)
    setRun({ steps, current: 0, result })
  }

  function generate() {
    if (access === 'unavailable') {
      onToast({
        kind: 'info',
        message: 'AI integration coming soon',
        detail:
          "We're building a way to connect your own AI to Open HR. We'll let you know when it's ready",
      })
    } else if (access === 'restricted') {
      onToast({
        kind: 'info',
        message: 'Admin access needed',
        detail: 'Ask your workspace admin to connect AI tools or give you permission.',
        action: {
          label: 'Request access',
          onClick: () => onToast({ kind: 'done', message: 'Request sent' }),
        },
      })
    } else if (access === 'disconnected') {
      setConnecting(true)
    } else {
      start(GENERATE_STEPS, draftDescription({ title, team, context: value }))
    }
  }

  function connect() {
    setConnecting(false)
    if (connectError) {
      const copy = CONNECT_ERRORS[connectError]
      onToast({
        kind: 'error',
        message: copy.message,
        detail: copy.detail,
        // The design stops at the button: its note says what each one leads
        // to is still to be designed.
        action: { label: copy.action, onClick: () => {} },
      })
      return
    }
    onAccessChange('connected')
    onToast({
      kind: 'done',
      message: 'MCP connected.',
      detail: 'You can disconnect it anytime in Account settings then MCPs',
    })
  }

  const trigger = (
    <Button
      variant="tertiary"
      accent="blue"
      size="sm"
      aria-haspopup={hasDraft ? 'menu' : undefined}
      aria-expanded={hasDraft ? menu !== null : undefined}
      disabled={run !== null}
      onClick={(event) => {
        if (!hasDraft) {
          generate()
          return
        }
        setMenu(
          menu
            ? null
            : { type: 'edits', anchor: toAnchor(event.currentTarget.getBoundingClientRect()) },
        )
      }}
      // The toolbar's slot already sits it 2px into the editor's padding (10px
      // from the border). A margin of its own as well squeezed it 2px, which
      // cut "Generate" short.
      iconPrefix={<DashboardIcon name="sparkles-solid" size={14} />}
      iconSuffix={hasDraft ? <DashboardIcon name="chevron-down-solid" size={14} /> : undefined}
    >
      {hasDraft ? 'Edit with AI' : 'Generate'}
    </Button>
  )

  return (
    <div className="relative">
      <RichTextInput
        label="Full Job Description"
        placeholder={
          access === 'connected'
            ? 'Add some context so AI can write a better draft'
            : 'Write or paste the full job description'
        }
        value={value}
        onChange={onChange}
        showToolbar
        toolbarAction={trigger}
        showHelper
        helperText="Clear and specific wins"
        // Height limits are the designer's: 237px minimum, 500px maximum for
        // the field, so 181px to 444px for the text inside its toolbar and padding.
        // The corner handle can take the field on to 1000px (not in Figma).
        editorHeight={{ min: 181, max: 444, dragMax: 944 }}
      />
      {run ? <ProgressList run={run} /> : null}

      {connecting ? (
        <McpModal
          endpoint={mcpEndpoint(workspace)}
          onDone={connect}
          onClose={() => setConnecting(false)}
        />
      ) : null}

      {menu?.type === 'edits' ? (
        <Floating
          anchor={menu.anchor}
          place={underRight(menu.anchor)}
          onClose={() => setMenu(null)}
        >
          <FloatingInput width={220} listProps={{ 'aria-label': 'Edit with AI' }}>
            <FloatingInputSection border>
              <ListItemDefault
                icon={<DashboardIcon name="sparkles-solid" size={14} />}
                mainText="Regenerate from scratch"
                onClick={() =>
                  start(GENERATE_STEPS, draftDescription({ title, team, context: '' }))
                }
              />
            </FloatingInputSection>
            <FloatingInputSection border>
              <ListItemDefault
                icon={<DashboardIcon name="scissors-solid" size={14} />}
                mainText="Make it shorter"
                onClick={() => start(editSteps('Making it shorter'), shortenDescription(value))}
              />
              <ListItemDefault
                icon={<DashboardIcon name="bars-3-bottom-left-solid" size={14} />}
                mainText="Make it Longer"
                onClick={() => start(editSteps('Making it longer'), lengthenDescription(value))}
              />
              <ListItemWithIcon
                icon={<DashboardIcon name="arrow-trending-up-outline" size={14} />}
                mainText="Improve the content"
                trailingIcon={<DashboardIcon name="chevron-right-outline" size={14} />}
                onClick={() => setMenu({ type: 'improve', anchor: menu.anchor })}
              />
              <ListItemDefault
                icon={<DashboardIcon name="pencil-square-solid" size={14} />}
                mainText="Describe a change"
                onClick={() => setMenu({ type: 'describe' })}
              />
            </FloatingInputSection>
            <FloatingInputSection>
              <ListItemDefault
                danger
                icon={<DashboardIcon name="trash-solid" size={14} />}
                mainText="Clear description"
                onClick={() => {
                  setMenu(null)
                  setDrafted(false)
                  onChange('')
                }}
              />
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}

      {menu?.type === 'improve' ? (
        <Floating
          anchor={menu.anchor}
          place={underRight(menu.anchor)}
          onClose={() => setMenu(null)}
        >
          <FloatingInput
            width={220}
            header={
              <FloatingHeader
                title="Improve the content"
                navigation="back"
                onNavigate={() => setMenu({ type: 'edits', anchor: menu.anchor })}
              />
            }
            listProps={{ 'aria-label': 'Improve the content' }}
          >
            <FloatingInputSection border>
              {IMPROVEMENTS.map((improvement) => (
                <ListItemDefault
                  key={improvement.value}
                  icon={<DashboardIcon name="circle-empty-solid" size={14} />}
                  mainText={improvement.label}
                  onClick={() =>
                    start(editSteps(improvement.step), improveDescription(value, improvement.value))
                  }
                />
              ))}
            </FloatingInputSection>
            <FloatingInputSection>
              <ListItemDefault
                icon={<DashboardIcon name="pencil-square-solid" size={14} />}
                mainText="Describe what to improve"
                onClick={() => setMenu({ type: 'describe' })}
              />
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}

      {menu?.type === 'describe' ? <DescribePanel onClose={() => setMenu(null)} /> : null}
    </div>
  )
}

export { DescriptionField }
export type { DescriptionFieldProps }
