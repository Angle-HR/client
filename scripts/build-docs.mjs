// Builds the data behind the live docs at /docs, so the pages always match
// the code:
//   - props tables, read from the components' TypeScript types
//   - example source, read from docs/examples and syntax-highlighted
//   - design tokens, read from styles/design-system/*.css
// Runs from `dev` and `build` (and `npm run docs:gen`). Output goes to
// docs/generated, which is gitignored. When none of the inputs changed since
// the last run it stops at once; `--force` rebuilds anyway.
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { availableParallelism, cpus, totalmem } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'

import { createHighlighter } from 'shiki'

import { readProps } from './build-docs-props.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = resolve(root, 'docs/generated')
await mkdir(out, { recursive: true })

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  const files = await Promise.all(
    entries.map((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])),
  )
  return files.flat()
}

/* ── Skip when nothing changed ─────────────────────────────────────────── */

// Props types can come from any source file, so every .ts/.tsx/.css outside
// node_modules counts, plus the icon names. A prop's type can also come from a
// package, so the lockfiles count too, with npm's record of what is installed
// and the installed parsers' versions (node_modules can lag the lockfiles).
const sourceDirs = ['app', 'components', 'config', 'docs/examples', 'lib', 'providers', 'styles']
const inputs = [
  'scripts/build-docs.mjs',
  'scripts/build-docs-props.mjs',
  'tsconfig.json',
  'bun.lock',
  'package-lock.json',
  'node_modules/.package-lock.json',
  ...['react-docgen-typescript', 'shiki', 'typescript', '@types/react'].map(
    (pkg) => `node_modules/${pkg}/package.json`,
  ),
  ...(await Promise.all(sourceDirs.map((dir) => walk(resolve(root, dir)))))
    .flat()
    .filter((file) => /\.(tsx?|css)$/.test(file))
    .map((file) => relative(root, file))
    // Tests never reach the docs, and editing one shouldn't cost a rebuild.
    .filter((file) => !/(\.test\.tsx?$|(^|\/)__tests__\/)/.test(file))
    .sort(),
]
const hash = createHash('sha256')
for (const file of inputs) {
  hash.update(`${file}\0`)
  hash.update(await readFile(resolve(root, file)).catch(() => ''))
}
hash.update((await readdir(resolve(root, 'public/dashboard/icons'))).sort().join('\n'))
const inputsHash = hash.digest('hex')
const stamp = join(out, '.inputs-hash')
const outputs = ['props.json', 'examples.json', 'tokens.json']
const upToDate =
  !process.argv.includes('--force') &&
  (await readFile(stamp, 'utf8').catch(() => '')) === inputsHash &&
  (
    await Promise.all(
      outputs.map((f) =>
        readFile(join(out, f)).then(
          () => true,
          () => false,
        ),
      ),
    )
  ).every(Boolean)
if (upToDate) {
  console.log('build-docs: up to date')
  process.exit(0)
}

/* ── Props ──────────────────────────────────────────────────────────────── */

// Components that have a docs page. Add a line here when a page is added.
const documented = [
  { file: 'components/ui/button/button.tsx', name: 'Button' },
  { file: 'components/ui/button/icon-button.tsx', name: 'IconButton' },
  { file: 'components/ui/button/text-button.tsx', name: 'TextButton' },
  { file: 'components/ui/button/flow-button.tsx', name: 'FlowButton' },
  { file: 'components/ui/button/label-button.tsx', name: 'LabelButton' },
  { file: 'components/ui/selection-controls/checkbox.tsx', name: 'Checkbox' },
  { file: 'components/ui/selection-controls/radio-button.tsx', name: 'RadioButton' },
  { file: 'components/ui/selection-controls/toggle.tsx', name: 'Toggle' },
  { file: 'components/ui/editable-item/editable-item.tsx', name: 'EditableItem' },
  { file: 'components/ui/editable-item/editable-item.tsx', name: 'EditableItemAdd' },
  { file: 'components/ui/editable-item/editable-item-list.tsx', name: 'EditableItemList' },
  { file: 'components/ui/editable-item/choice-item.tsx', name: 'ChoiceItem' },
  { file: 'components/ui/editable-item/dropdown-item.tsx', name: 'DropdownItem' },
  { file: 'components/ui/linear-scale/linear-scale.tsx', name: 'LinearScale' },
  { file: 'components/ui/linear-scale/linear-selection-item.tsx', name: 'LinearSelectionItem' },
  { file: 'components/ui/tooltip/tooltip.tsx', name: 'Tooltip' },
  { file: 'components/ui/stepper/stepper.tsx', name: 'Stepper' },
  { file: 'components/ui/page-title/page-title.tsx', name: 'PageTitle' },
  { file: 'components/ui/tags/tag.tsx', name: 'Tag' },
  { file: 'components/ui/tags/chip.tsx', name: 'Chip' },
  { file: 'components/ui/table/table.tsx', name: 'Table' },
  { file: 'components/ui/table/table.tsx', name: 'TableGroupHeader' },
  { file: 'components/ui/table/table.tsx', name: 'TableColumnLabels' },
  { file: 'components/ui/table/table.tsx', name: 'TableRow' },
  { file: 'components/ui/table/table.tsx', name: 'TableLeadCell' },
  { file: 'components/ui/table/table.tsx', name: 'TableTitle' },
  { file: 'components/ui/table/table.tsx', name: 'TableCell' },
  { file: 'components/ui/table/table.tsx', name: 'TableMoreButton' },
  { file: 'components/ui/avatar/avatar.tsx', name: 'Avatar' },
  { file: 'components/ui/avatar/avatar-pair.tsx', name: 'AvatarPair' },
  { file: 'components/ui/avatar/avatar-stack.tsx', name: 'AvatarStack' },
  { file: 'components/ui/avatar/avatar-icon.tsx', name: 'AvatarIcon' },
  { file: 'components/ui/input/text-input.tsx', name: 'TextInput' },
  { file: 'components/ui/input/input.tsx', name: 'Input' },
  { file: 'components/ui/input/date-input.tsx', name: 'DateInput' },
  { file: 'components/ui/input/time-input.tsx', name: 'TimeInput' },
  { file: 'components/ui/avatar/user-chip.tsx', name: 'UserChip' },
  { file: 'components/ui/event-row/event-row.tsx', name: 'EventRow' },
  { file: 'components/ui/list/list-item-permission.tsx', name: 'ListItemPermission' },
  { file: 'components/ui/input/calendar.tsx', name: 'Calendar' },
  { file: 'components/ui/input/label-wrapper.tsx', name: 'LabelWrapper' },
  { file: 'components/ui/textarea/textarea.tsx', name: 'Textarea' },
  { file: 'components/ui/textarea/textarea-field.tsx', name: 'TextareaField' },
  { file: 'components/ui/group-input/group-input.tsx', name: 'GroupInput' },
  { file: 'components/ui/group-input/group-input-field.tsx', name: 'GroupInputField' },
  { file: 'components/ui/group-input/group-input-left-flag.tsx', name: 'GroupInputLeftFlag' },
  {
    file: 'components/ui/group-input/group-input-left-currency.tsx',
    name: 'GroupInputLeftCurrency',
  },
  { file: 'components/ui/group-input/group-input-left-text.tsx', name: 'GroupInputLeftText' },
  { file: 'components/ui/group-input/group-input-right-text.tsx', name: 'GroupInputRightText' },
  {
    file: 'components/ui/group-input/group-selection-field.tsx',
    name: 'GroupSelectionField',
  },
  { file: 'components/ui/otp-input/otp-input.tsx', name: 'OTPInput' },
  { file: 'components/ui/otp-input/otp-cell.tsx', name: 'OTPCell' },
  { file: 'components/ui/input-code/input-code.tsx', name: 'InputCode' },
  { file: 'components/ui/input-code/code-field.tsx', name: 'CodeField' },
  { file: 'components/ui/rich-text-input/rich-text-input.tsx', name: 'RichTextInput' },
  { file: 'components/ui/rich-text-input/rich-text-field.tsx', name: 'RichTextField' },
  { file: 'components/ui/file-upload/file-upload.tsx', name: 'FileUpload' },
  { file: 'components/ui/slots/slots.tsx', name: 'Slots' },
  { file: 'components/ui/list/list-item-default.tsx', name: 'ListItemDefault' },
  { file: 'components/ui/list/list-item-with-icon.tsx', name: 'ListItemWithIcon' },
  { file: 'components/ui/list/list-item-selected.tsx', name: 'ListItemSelected' },
  { file: 'components/ui/list/list-item-multi-select.tsx', name: 'ListItemMultiSelect' },
  { file: 'components/ui/list/list-item-button.tsx', name: 'ListItemButton' },
  { file: 'components/ui/list/list-item-toggle.tsx', name: 'ListItemToggle' },
  { file: 'components/ui/list/list-item-radio-selection.tsx', name: 'ListItemRadioSelection' },
  { file: 'components/ui/list/list-item-picker.tsx', name: 'ListItemPicker' },
  { file: 'components/ui/list/list-item-prod.tsx', name: 'ListItemProd' },
  {
    file: 'components/ui/list/list-item-custom-illustration.tsx',
    name: 'ListItemCustomIllustration',
  },
  { file: 'components/ui/file-upload/image-upload.tsx', name: 'ImageUpload' },
  { file: 'components/ui/file-upload/file-uploaded-item.tsx', name: 'FileUploadedItem' },
  { file: 'components/ui/file-upload/file-dropzone-text.tsx', name: 'FileDropzoneText' },
  { file: 'components/ui/input-selection/input-selection.tsx', name: 'InputSelection' },
  { file: 'components/ui/input-selection/selection-field.tsx', name: 'SelectionField' },
  { file: 'components/ui/segmented-control/segmented-control.tsx', name: 'SegmentedControl' },
  {
    file: 'components/ui/segmented-control/segmented-control-item.tsx',
    name: 'SegmentedControlItem',
  },
  { file: 'components/ui/filter/filtering-item.tsx', name: 'FilteringItem' },
  { file: 'components/ui/filter/filtering-item.tsx', name: 'SortItem' },
  { file: 'components/ui/filter/filter-selection.tsx', name: 'FilterSelection' },
  { file: 'components/ui/filter/filter-selection.tsx', name: 'FilterLogic' },
  { file: 'components/ui/filter/sort-selection.tsx', name: 'SortSelection' },
  { file: 'components/ui/floating-input/floating-input.tsx', name: 'FloatingInput' },
  { file: 'components/ui/floating-input/floating-input.tsx', name: 'FloatingInputSection' },
  { file: 'components/ui/floating-input/floating-input.tsx', name: 'FloatingSubHeader' },
  { file: 'components/ui/floating-input/floating-input.tsx', name: 'FloatingHeader' },
  {
    file: 'components/ui/floating-input/floating-input-search.tsx',
    name: 'FloatingInputSearch',
  },
  { file: 'components/ui/tabs/tabs.tsx', name: 'Tabs' },
  { file: 'components/ui/tabs/tab-item.tsx', name: 'TabItem' },
  { file: 'components/ui/banner/banner-small.tsx', name: 'BannerSmall' },
  { file: 'components/ui/banner/toaster.tsx', name: 'Toaster' },
  { file: 'components/ui/banner/banner-large.tsx', name: 'BannerLarge' },
  { file: 'components/ui/banner/banner-info.tsx', name: 'BannerInfo' },
  { file: 'components/ui/notification/notification.tsx', name: 'Notification' },
  { file: 'components/ui/notification/divider.tsx', name: 'Divider' },
  { file: 'components/ui/notification/contact-us.tsx', name: 'ContactUsButton' },
  { file: 'components/ui/skeleton/skeleton.tsx', name: 'Skeleton' },
  { file: 'components/ui/status/status.tsx', name: 'Status' },
  { file: 'components/ui/modal/modal.tsx', name: 'Modal' },
  { file: 'components/ui/sidebar/sidebar.tsx', name: 'Sidebar' },
  { file: 'components/ui/sidebar/item.tsx', name: 'SidebarItem' },
  { file: 'components/ui/sidebar/title.tsx', name: 'SidebarTitle' },
  { file: 'components/ui/sidebar/group-item.tsx', name: 'SidebarGroupItem' },
  { file: 'components/ui/sidebar/company-selector.tsx', name: 'CompanySelector' },
  { file: 'components/applications/stage-chip.tsx', name: 'StageChip' },
  { file: 'components/applications/stage-chip.tsx', name: 'StageAvatar' },
  { file: 'components/jobs/selection-toolbar.tsx', name: 'SelectionToolbar' },
  { file: 'components/applications/bulk-bar.tsx', name: 'BulkBar' },
  { file: 'components/jobs/job-menus.tsx', name: 'JobRowMenu' },
  { file: 'components/jobs/job-menus.tsx', name: 'ColumnMenu' },
  { file: 'components/jobs/job-menus.tsx', name: 'FloatingMenu' },
  { file: 'components/jobs/job-menus.tsx', name: 'MenuRow' },
  { file: 'components/applications/move-to-menu.tsx', name: 'MoveToMenu' },
  { file: 'components/applications/candidate-row-menu.tsx', name: 'CandidateRowMenu' },
  { file: 'components/applications/tag-picker.tsx', name: 'TagPicker' },
  { file: 'components/jobs/create/access-menu.tsx', name: 'AccessMenu' },
  { file: 'components/jobs/create/access-menu.tsx', name: 'AccessMenuItem' },
  { file: 'components/ui/event-row/event-menu.tsx', name: 'EventMenu' },
  { file: 'components/jobs/jobs-board.tsx', name: 'JobsBoard' },
  { file: 'components/applications/candidates-board.tsx', name: 'CandidatesBoard' },
  { file: 'components/jobs/board-drag.tsx', name: 'BoardDropOverlay' },
  { file: 'components/dashboard/no-matches.tsx', name: 'NoMatches' },
  { file: 'components/jobs/managers-picker.tsx', name: 'ManagersPicker' },
  { file: 'components/jobs/managers-chip.tsx', name: 'ManagersChip' },
  { file: 'components/applications/reviewers-picker.tsx', name: 'ReviewersPicker' },
  { file: 'components/applications/reviewers-picker.tsx', name: 'PeopleList' },
  { file: 'components/applications/person-card.tsx', name: 'PersonCard' },
  { file: 'components/applications/notes/note-field.tsx', name: 'NoteField' },
  { file: 'components/applications/notes/note-field.tsx', name: 'NoteText' },
]

// Split across worker threads: each file needs its own TypeScript program
// (about 0.3 s each), which made this step take 30 s on one thread. Each worker
// holds about 0.8 GB, and more than four was no faster on an M4 Pro, so the
// pool is sized from the memory this process may use (a container's limit).
const cores = typeof availableParallelism === 'function' ? availableParallelism() : cpus().length
const memory = Math.min(totalmem(), process.constrainedMemory?.() || Infinity)
const workers = Math.max(1, Math.min(4, cores - 1, Math.floor(memory / 3e9)))
const tsconfig = resolve(root, 'tsconfig.json')
const items = documented.map(({ file, name }) => ({ file: resolve(root, file), name }))
const shares = Array.from({ length: workers }, (_, i) => items.filter((_, j) => j % workers === i))
const inWorker = (share) =>
  new Promise((done, fail) => {
    const worker = new Worker(new URL('./build-docs-props.mjs', import.meta.url), {
      workerData: { tsconfig, items: share },
    })
    worker.once('message', done)
    worker.once('error', fail)
    worker.once('exit', (code) => fail(new Error(`props worker exited with ${code}`)))
  })
// The Docker build runs this under Bun: if a worker can't start or fails,
// read everything on this thread instead, as the script used to.
const results = await Promise.all(shares.map(inWorker)).catch((error) => {
  console.warn(`build-docs: props workers failed (${error.message}); reading props on one thread`)
  return [readProps(tsconfig, items)]
})
const props = {}
for (const { name } of documented) props[name] = results.find((r) => name in r)[name]

/* ── Examples ───────────────────────────────────────────────────────────── */

const highlighter = await createHighlighter({
  themes: ['github-light', 'github-dark-default'],
  langs: ['tsx', 'css'],
})

const examples = {}
for (const file of (await walk(resolve(root, 'docs/examples'))).filter((f) => f.endsWith('.tsx'))) {
  const key = relative(resolve(root, 'docs/examples'), file).replace(/\.tsx$/, '')
  // Hide lines marked `// docs-hide` (e.g. the demo's own wrapper styling).
  const code = (await readFile(file, 'utf8'))
    .split('\n')
    .filter((line) => !line.includes('// docs-hide'))
    .join('\n')
    .trim()
  examples[key] = {
    code,
    html: highlighter.codeToHtml(code, {
      lang: 'tsx',
      themes: { light: 'github-light', dark: 'github-dark-default' },
      defaultColor: false,
    }),
  }
}

/* ── Tokens ─────────────────────────────────────────────────────────────── */

const css = (name) => readFile(resolve(root, 'styles/design-system', name), 'utf8')
const [primitivesCss, tokensCss, typographyCss, spacingCss, shadowsCss] = await Promise.all(
  ['primitives.css', 'tokens.css', 'typography.css', 'spacing.css', 'shadows.css'].map(css),
)

const declRe = /--([\w-]+)\s*:\s*([^;]+);/g
const vars = (text) =>
  Object.fromEntries([...text.matchAll(declRe)].map((m) => [m[1], m[2].trim()]))

// Splits a block into "── Group ──" sections, keeping declaration order.
function grouped(block) {
  const groups = []
  let current = { name: 'Other', tokens: [] }
  for (const line of block.split('\n')) {
    const heading = line.match(/\/\*\s*[─-]+\s*(.+?)\s*[─-]+\s*\*\//)
    if (heading) {
      if (current.tokens.length) groups.push(current)
      current = { name: heading[1], tokens: [] }
      continue
    }
    const decl = line.match(/^\s*--([\w-]+)\s*:\s*([^;]+);/)
    if (decl) current.tokens.push({ name: decl[1], value: decl[2].trim() })
  }
  if (current.tokens.length) groups.push(current)
  return groups
}

function blockAfter(text, marker) {
  const start = text.indexOf(marker)
  if (start < 0) throw new Error(`build-docs: "${marker}" not found`)
  const open = text.indexOf('{', start)
  let depth = 0
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++
    if (text[i] === '}' && --depth === 0) return text.slice(open + 1, i)
  }
  throw new Error(`build-docs: unclosed block after "${marker}"`)
}

const primitives = vars(primitivesCss)
const resolvePrimitive = (value) => {
  const m = value.match(/^var\(--([\w-]+)\)$/)
  if (!m) return { ref: null, value }
  return { ref: m[1], value: primitives[m[1]] ?? value }
}

const lightBlock = blockAfter(tokensCss, ':root {')
const darkVars = vars(blockAfter(tokensCss, ':root[data-theme="dark"]'))
const colours = grouped(lightBlock).map((g) => ({
  name: g.name,
  tokens: g.tokens.map((t) => ({
    name: t.name,
    light: resolvePrimitive(t.value),
    dark: resolvePrimitive(darkVars[t.name] ?? t.value),
  })),
}))

const primitiveGroups = grouped(blockAfter(primitivesCss, ':root {'))

const typeVars = vars(typographyCss)
const px = (value) => {
  const ref = value.match(/var\(--([\w-]+)\)/)?.[1]
  const raw = ref ? typeVars[ref] : value
  if (!raw) return value
  const rem = raw.match(/^(-?[\d.]+)rem$/)
  return rem ? `${+(parseFloat(rem[1]) * 16).toFixed(2)}px` : raw
}
const typography = []
for (const m of typographyCss.matchAll(/((?:\.[\w-]+,?\s*)+)\{([^}]*font-size[^}]*)\}/g)) {
  const classes = m[1]
    .split(',')
    .map((s) => s.trim().slice(1))
    .filter(Boolean)
  const body = vars(
    m[2].replace(/(font-size|line-height|letter-spacing|font-family)\s*:/g, '--$1:'),
  )
  typography.push({
    name: classes[0].replace(/-(regular|medium|semibold)$/, ''),
    classes,
    size: px(body['font-size']),
    lineHeight: px(body['line-height']),
    letterSpacing:
      body['letter-spacing'] && !/^0(px|em|rem)?$/.test(px(body['letter-spacing']))
        ? px(body['letter-spacing'])
        : null,
    mono: (body['font-family'] ?? '').includes('mono'),
  })
}

const spacing = grouped(blockAfter(spacingCss, ':root {'))
const shadows = grouped(blockAfter(shadowsCss, ':root {'))

// Icon library: public/dashboard/icons holds each Figma icon as
// <name>-outline.svg and <name>-solid.svg (plus a few one-off assets).
const iconFiles = await readdir(resolve(root, 'public/dashboard/icons'))
const icons = [
  ...new Set(
    iconFiles
      .filter((f) => /-(outline|solid)\.svg$/.test(f))
      .map((f) => f.replace(/-(outline|solid)\.svg$/, '')),
  ),
].sort()

const tokens = { colours, primitives: primitiveGroups, typography, spacing, shadows, icons }

/* ── Write ──────────────────────────────────────────────────────────────── */

await Promise.all([
  writeFile(join(out, 'props.json'), JSON.stringify(props, null, 2)),
  writeFile(join(out, 'examples.json'), JSON.stringify(examples, null, 2)),
  writeFile(join(out, 'tokens.json'), JSON.stringify(tokens, null, 2)),
])
await writeFile(stamp, inputsHash)
console.log(
  `build-docs: ${Object.keys(props).length} props tables, ${Object.keys(examples).length} examples, ` +
    `${colours.reduce((n, g) => n + g.tokens.length, 0)} colour tokens, ${typography.length} text styles, ${icons.length} icons`,
)
