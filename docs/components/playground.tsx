'use client'

// Pick a built component, change its props and try it. The controls come
// from the props the component's TypeScript types declare.
import { Component, useMemo, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { TextInput } from '@/components/ui/input'
import { InputSelection } from '@/components/ui/input-selection/input-selection'
import { Toggle } from '@/components/ui/selection-controls'
import props from '@/docs/generated/props.json'
import { ENTRIES, type PlaygroundEntry, type Props } from '@/docs/playground/entries'

interface PropRow {
  name: string
  type: string
  values: string[] | null
  required: boolean
  defaultValue: string | null
  description: string
}

type Control =
  | {
      kind: 'select'
      name: string
      options: (string | number)[]
      fallback?: string | number
      hint: string
    }
  | { kind: 'boolean'; name: string; fallback?: boolean; hint: string; code?: string }
  | { kind: 'string' | 'number'; name: string; fallback?: string | number; hint: string }

const ROWS = props as Record<string, PropRow[]>
const NEVER = new Set(['className', 'id', 'name', 'autoComplete', 'children', 'as', 'href'])

const parse = (value: string) => {
  try {
    return JSON.parse(value) as string | number
  } catch {
    return value
  }
}

/** The props that can have a control: unions, booleans, strings and numbers. */
function controlsFor(entry: PlaygroundEntry): Control[] {
  const hidden = new Set(entry.hide)
  const controls: Control[] = []
  for (const row of ROWS[entry.name] ?? []) {
    if (NEVER.has(row.name) || hidden.has(row.name) || row.name.startsWith('aria-')) continue
    if (row.name.startsWith('on') || row.name.startsWith('default')) continue
    const fallback = row.defaultValue == null ? undefined : parse(row.defaultValue)
    const values = row.values?.map(parse)
    if (values?.length && values.every((v) => typeof v === 'string' || typeof v === 'number')) {
      controls.push({
        kind: 'select',
        name: row.name,
        options: values,
        fallback,
        hint: row.description,
      })
    } else if (row.type === 'boolean') {
      controls.push({
        kind: 'boolean',
        name: row.name,
        fallback: fallback === 'true' || fallback === (true as never),
        hint: row.description,
      })
    } else if (row.type === 'string' || row.type === 'number') {
      controls.push({ kind: row.type, name: row.name, fallback, hint: row.description })
    }
  }
  for (const [name, code] of Object.entries(entry.switches ?? {}))
    controls.push({ kind: 'boolean', name, fallback: false, hint: '', code })
  return controls
}

/** The JSX for what's on screen, leaving out props left at their default. */
function codeFor(entry: PlaygroundEntry, values: Props, controls: Control[], children?: string) {
  const attrs = controls.flatMap((control) => {
    const value = values[control.name]
    if (value === undefined || value === '' || value === control.fallback) return []
    if (control.kind === 'boolean')
      return value ? [control.code ?? control.name] : [`${control.name}={false}`]
    if (typeof value === 'number') return [`${control.name}={${value}}`]
    return [`${control.name}=${JSON.stringify(value)}`]
  })
  const open =
    attrs.length > 2
      ? `<${entry.name}\n  ${attrs.join('\n  ')}\n`
      : `<${entry.name}${attrs.map((a) => ` ${a}`).join('')}`
  const body = children
    ? `${open}>${children}</${entry.name}>`
    : `${open}${attrs.length > 2 ? '' : ' '}/>`
  return `import { ${entry.name} } from '${entry.importFrom}'\n\n${body}`
}

class PreviewBoundary extends Component<{ children: ReactNode }, { error?: string }> {
  state: { error?: string } = {}
  static getDerivedStateFromError(error: Error) {
    return { error: error.message }
  }
  render() {
    if (this.state.error)
      return (
        <p className="body-s-regular text-text-error">
          This combination doesn&apos;t render: {this.state.error}
        </p>
      )
    return this.props.children
  }
}

function EntryPlayground({ entry }: { entry: PlaygroundEntry }) {
  const controls = useMemo(() => controlsFor(entry), [entry])
  const [values, setValues] = useState<Props>(() => ({ ...entry.defaults }))
  const [children, setChildren] = useState(entry.children)
  const set = (name: string, value: unknown) => setValues((all) => ({ ...all, [name]: value }))

  const live = Object.fromEntries(
    Object.entries(values).filter(([, v]) => v !== '' && v !== undefined),
  )
  const Rendered = entry.component
  const preview = entry.render
    ? entry.render({ ...live, children })
    : Rendered && <Rendered {...live}>{children}</Rendered>
  const code = codeFor(entry, values, controls, children)

  return (
    <div className="flex flex-col gap-[16px]">
      <div
        aria-label={`${entry.name} preview`}
        role="region"
        className="flex min-h-[220px] items-center justify-center rounded-lg-10 bg-bg-secondary p-[32px] outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
      >
        <div style={entry.width ? { width: entry.width, maxWidth: '100%' } : undefined}>
          <PreviewBoundary key={JSON.stringify(values) + children}>{preview}</PreviewBoundary>
        </div>
      </div>

      <section aria-label="Props" className="grid gap-x-[16px] gap-y-[14px] sm:grid-cols-2">
        {entry.children !== undefined && (
          <TextInput
            size="sm"
            label="children"
            value={children ?? ''}
            onChange={(e) => setChildren(e.target.value)}
          />
        )}
        {controls.map((control) => {
          const value = values[control.name] ?? control.fallback
          if (control.kind === 'select')
            return (
              <InputSelection
                key={control.name}
                size="sm"
                label={control.name}
                options={control.options.map((o) => ({ value: String(o), label: String(o) }))}
                value={value === undefined ? '' : String(value)}
                placeholder="Not set"
                onChange={(next) => {
                  const picked = control.options.find((o) => String(o) === next)
                  set(control.name, picked)
                }}
              />
            )
          if (control.kind === 'boolean')
            return (
              <label
                key={control.name}
                className="flex h-[32px] items-center justify-between gap-[8px] self-end rounded-sm-7 px-[2px] body-s-regular text-text-primary"
              >
                <code className="body-s-medium">{control.name}</code>
                <Toggle
                  aria-label={control.name}
                  toggled={Boolean(value)}
                  onChange={(on) => set(control.name, on)}
                />
              </label>
            )
          return (
            <TextInput
              key={control.name}
              size="sm"
              label={control.name}
              type={control.kind === 'number' ? 'number' : 'text'}
              value={value === undefined ? '' : String(value)}
              onChange={(e) =>
                set(
                  control.name,
                  control.kind === 'number' && e.target.value !== ''
                    ? Number(e.target.value)
                    : e.target.value,
                )
              }
            />
          )
        })}
      </section>

      <div className="flex items-center justify-between gap-[8px]">
        <p className="body-s-medium text-text-primary">Code</p>
        <div className="flex gap-[6px]">
          <Button
            size="sm"
            variant="tertiary"
            onClick={() => {
              setValues({ ...entry.defaults })
              setChildren(entry.children)
            }}
          >
            Reset
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigator.clipboard?.writeText(code)}
          >
            Copy
          </Button>
        </div>
      </div>
      <pre
        data-playground-code
        className="docs-scroll-focus overflow-x-auto rounded-lg-10 bg-bg-secondary p-[16px] text-[13px] leading-[20px] text-text-primary outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
        tabIndex={0}
      >
        <code>{code}</code>
      </pre>
    </div>
  )
}

const FIRST = ENTRIES[0]!

function Playground() {
  const [name, setName] = useState(FIRST.name)
  const entry = ENTRIES.find((e) => e.name === name) ?? FIRST
  return (
    <div className="not-prose flex flex-col gap-[20px]">
      <InputSelection
        label="Component"
        searchable
        options={ENTRIES.map((e) => ({ value: e.name, label: `${e.name} · ${e.group}` }))}
        value={name}
        onChange={(next) => typeof next === 'string' && next && setName(next)}
        className="max-w-[320px]"
      />
      <EntryPlayground key={entry.name} entry={entry} />
    </div>
  )
}

export { EntryPlayground, Playground }
