// The /docs sidebar. A page appears here once it exists under app/docs.

interface DocsNavItem {
  label: string
  href: string
  /** Other words people search for it by (⌘K), e.g. "dialog" for Modal. */
  keywords?: string[]
}

interface DocsNavGroup {
  key: string
  title: string
  /** File in public/dashboard/icons, without "-outline.svg". */
  icon: string
  items: DocsNavItem[]
}

const DOCS_HOME: DocsNavItem = {
  label: 'Overview',
  href: '/docs',
  keywords: ['home', 'introduction'],
}
const DOCS_PLAYGROUND: DocsNavItem = {
  label: 'Playground',
  href: '/docs/playground',
  keywords: ['props', 'try'],
}

const DOCS_NAV: DocsNavGroup[] = [
  {
    key: 'foundations',
    title: 'Foundations',
    icon: 'swatch',
    items: [
      {
        label: 'Colours',
        href: '/docs/foundations/colours',
        keywords: ['colors', 'palette', 'tokens'],
      },
      {
        label: 'Typography',
        href: '/docs/foundations/typography',
        keywords: ['fonts', 'type', 'text styles'],
      },
      {
        label: 'Spacing and radius',
        href: '/docs/foundations/spacing',
        keywords: ['padding', 'gap', 'corners'],
      },
      { label: 'Shadows', href: '/docs/foundations/shadows', keywords: ['elevation', 'effects'] },
      { label: 'Icons', href: '/docs/foundations/icons', keywords: ['glyphs', 'svg'] },
    ],
  },
  {
    key: 'buttons',
    title: 'Buttons',
    icon: 'cursor-arrow-rays',
    items: [
      { label: 'Button', href: '/docs/components/button' },
      { label: 'Icon Button', href: '/docs/components/icon-button' },
      { label: 'Text Button', href: '/docs/components/text-button', keywords: ['link'] },
      { label: 'Flow Button', href: '/docs/components/flow-button' },
      { label: 'Label Button', href: '/docs/components/label-button' },
    ],
  },
  {
    key: 'selection-controls',
    title: 'Selection controls',
    icon: 'check-circle',
    items: [
      { label: 'Checkbox', href: '/docs/components/checkbox' },
      { label: 'Radio Button', href: '/docs/components/radio-button' },
      { label: 'Toggle', href: '/docs/components/toggle', keywords: ['switch'] },
      {
        label: 'Editable item',
        href: '/docs/components/editable-item',
        keywords: ['option', 'rename', 'drag', 'reorder', 'dropdown item', 'add option'],
      },
      {
        label: 'Linear scale',
        href: '/docs/components/linear-scale',
        keywords: ['linear selection item', 'rating', 'score', 'nps', '1 to 10'],
      },
    ],
  },
  {
    key: 'tags',
    title: 'Tags',
    icon: 'tag',
    items: [
      { label: 'Tag', href: '/docs/components/tag', keywords: ['badge', 'pill', 'label'] },
      { label: 'Chip', href: '/docs/components/chip', keywords: ['pill', 'filter'] },
      {
        label: 'Stage chip',
        href: '/docs/components/stage-chip',
        keywords: ['pipeline', 'candidate stage', 'StageAvatar'],
      },
    ],
  },
  {
    key: 'avatars',
    title: 'Avatars',
    icon: 'user-circle',
    items: [
      {
        label: 'Avatar',
        href: '/docs/components/avatar',
        keywords: ['profile picture', 'initials'],
      },
      { label: 'Avatar stack', href: '/docs/components/avatar-stack' },
      {
        label: 'Icon container',
        href: '/docs/components/icon-container',
        keywords: ['avatar container', 'icon or avatar', 'wrapped icon', 'AvatarIcon'],
      },
      {
        label: 'User chip',
        href: '/docs/components/user-chip',
        keywords: ['person', 'name and team', 'UserChip'],
      },
    ],
  },
  {
    key: 'inputs',
    title: 'Inputs',
    icon: 'pencil-square',
    items: [
      {
        label: 'Text input',
        href: '/docs/components/text-input',
        keywords: ['text field', 'search'],
      },
      {
        label: 'Text area',
        href: '/docs/components/text-area',
        keywords: ['textarea', 'multiline'],
      },
      { label: 'Group input', href: '/docs/components/group-input' },
      {
        label: 'OTP input',
        href: '/docs/components/otp-input',
        keywords: ['one-time code', 'verification code', 'pin'],
      },
      { label: 'Code input', href: '/docs/components/code-input' },
      {
        label: 'Rich text',
        href: '/docs/components/rich-text',
        keywords: ['editor', 'formatting', 'wysiwyg'],
      },
      {
        label: 'File upload',
        href: '/docs/components/file-upload',
        keywords: ['dropzone', 'attachment'],
      },
      {
        label: 'Selection',
        href: '/docs/components/selection',
        keywords: ['dropdown', 'select', 'combobox'],
      },
      {
        label: 'Segmented control',
        href: '/docs/components/segmented-control',
        keywords: ['toggle group', 'button group', 'switcher', 'view switcher'],
      },
      {
        label: 'Filter and sort',
        href: '/docs/components/filter',
        keywords: ['filter', 'sort', 'chip', 'condition', 'filter bar'],
      },
      { label: 'Date input', href: '/docs/components/date-input', keywords: ['date picker'] },
      { label: 'Calendar', href: '/docs/components/calendar', keywords: ['date picker'] },
      {
        label: 'Time input',
        href: '/docs/components/time-input',
        keywords: ['time picker', 'clock', 'hour'],
      },
      {
        label: 'People pickers',
        href: '/docs/components/people-pickers',
        keywords: [
          'managed by',
          'reviewers',
          'team',
          'hover card',
          'ManagersPicker',
          'ReviewersPicker',
          'PersonCard',
        ],
      },
      {
        label: 'Note field',
        href: '/docs/components/note-field',
        keywords: ['mention', '@', 'comment', 'NoteField'],
      },
    ],
  },
  {
    key: 'surfaces',
    title: 'Surfaces',
    icon: 'square-2-stack',
    items: [
      {
        label: 'Slots',
        href: '/docs/components/slots',
        keywords: ['menu', 'popover', 'surface', 'card'],
      },
      {
        label: 'List item',
        href: '/docs/components/list-item',
        keywords: ['row', 'menu item', 'option'],
      },
      {
        label: 'Table',
        href: '/docs/components/table',
        keywords: ['jobs', 'list', 'rows', 'columns', 'group', 'templates', 'grid'],
      },
      {
        label: 'Board',
        href: '/docs/components/board',
        keywords: [
          'kanban',
          'grid view',
          'cards',
          'drag',
          'columns',
          'JobsBoard',
          'CandidatesBoard',
        ],
      },
      {
        label: 'Selection bar',
        href: '/docs/components/selection-bar',
        keywords: ['bulk actions', 'toolbar', 'selected', 'BulkBar', 'SelectionToolbar'],
      },
      {
        label: 'Menus',
        href: '/docs/components/menus',
        keywords: ['row menu', 'context menu', 'right-click', 'more actions', 'move to', 'access'],
      },
      {
        label: 'Permission row',
        href: '/docs/components/list-item-permission',
        keywords: ['access', 'invite', 'share', 'ListItemPermission'],
      },
      {
        label: 'Event row',
        href: '/docs/components/event-row',
        keywords: ['interview', 'meeting', 'calendar', 'schedule', 'EventRow'],
      },
      { label: 'Modal', href: '/docs/components/modal', keywords: ['dialog', 'popup'] },
      {
        label: 'Unsaved changes',
        href: '/docs/components/unsaved-changes',
        keywords: ['discard', 'leave page', 'prompt', 'UnsavedChanges'],
      },
      {
        label: 'Floating input',
        href: '/docs/components/floating-input',
        keywords: ['menu', 'popover', 'dropdown', 'filter', 'search', 'picker'],
      },
      {
        label: 'Tooltip',
        href: '/docs/components/tooltip',
        keywords: ['tool tip', 'hint', 'label', 'hover'],
      },
    ],
  },
  {
    key: 'navigation',
    title: 'Navigation',
    icon: 'queue-list',
    items: [
      { label: 'Tabs', href: '/docs/components/tabs' },
      {
        label: 'Sidebar',
        href: '/docs/components/sidebar',
        keywords: ['navigation', 'nav', 'company selector', 'resize'],
      },
      {
        label: 'Stepper',
        href: '/docs/components/stepper',
        keywords: ['breadcrumb', 'trail', 'steps', 'StepperItem'],
      },
    ],
  },
  {
    key: 'document-items',
    title: 'Document items',
    icon: 'document-text',
    items: [
      {
        label: 'Page title',
        href: '/docs/components/page-title',
        keywords: ['page titles', 'heading', 'label', 'flow'],
      },
    ],
  },
  {
    key: 'feedback',
    title: 'Feedback',
    icon: 'bell',
    items: [
      {
        label: 'Banner',
        href: '/docs/components/banner',
        keywords: ['alert', 'callout', 'message'],
      },
      {
        label: 'Notification and divider',
        href: '/docs/components/notification',
        keywords: ['badge', 'count', 'dot', 'separator'],
      },
      {
        label: 'Skeleton',
        href: '/docs/components/skeleton',
        keywords: ['loading', 'placeholder', 'shimmer'],
      },
      {
        label: 'Spinner',
        href: '/docs/components/spinner',
        keywords: ['loading', 'loader', 'progress', 'busy', 'wait'],
      },
      {
        label: 'No matches',
        href: '/docs/components/no-matches',
        keywords: ['empty state', 'no results', 'filters', 'NoMatches'],
      },
      {
        label: 'Status',
        href: '/docs/components/status',
        keywords: ['state', 'compliance', 'success', 'warning', 'error', 'badge'],
      },
    ],
  },
]

export { DOCS_HOME, DOCS_NAV, DOCS_PLAYGROUND }
export type { DocsNavGroup, DocsNavItem }
