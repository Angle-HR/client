// The components the playground can show. Controls are made from each
// component's props in docs/generated/props.json; an entry only says how to
// render it and which props need a starting value. Add a line here when a
// component gets a docs page.
import { useState, type ComponentType, type ReactNode } from 'react'

import { StageChip } from '@/components/applications/stage-chip'
import { NoMatches } from '@/components/dashboard/no-matches'
import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { BannerLarge, BannerSmall } from '@/components/ui/banner'
import { Button, FlowButton, IconButton, LabelButton, TextButton } from '@/components/ui/button'
import { FileUpload, ImageUpload, type UploadedFile } from '@/components/ui/file-upload'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { MaskIcon } from '@/components/ui/icons'
import { DateInput, EMPTY_DATE, TextInput } from '@/components/ui/input'
import { InputCode } from '@/components/ui/input-code'
import { InputSelection } from '@/components/ui/input-selection/input-selection'
import {
  ListItemCustomIllustration,
  ListItemDefault,
  ListItemMultiSelect,
  ListItemProd,
  ListItemRadioSelection,
  ListItemSelected,
  ListItemWithIcon,
} from '@/components/ui/list'
import { Modal, ModalActions, type ModalProps } from '@/components/ui/modal'
import { Divider, Notification } from '@/components/ui/notification'
import { OTPInput } from '@/components/ui/otp-input'
import { RichTextInput } from '@/components/ui/rich-text-input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Checkbox, RadioButton, Toggle } from '@/components/ui/selection-controls'
import { SidebarItem, SidebarTitle } from '@/components/ui/sidebar'
import { Skeleton } from '@/components/ui/skeleton'
import { Slots } from '@/components/ui/slots'
import { TabItem } from '@/components/ui/tabs'
import { Chip, Tag } from '@/components/ui/tags'
import { downloadSample } from '@/docs/examples/file-upload/download-sample'

type Props = Record<string, unknown>

interface PlaygroundEntry {
  /** The name in props.json and in the import. */
  name: string
  group: string
  importFrom: string
  /** Starting props, shown in the controls and the code. */
  defaults?: Props
  /** Props with no control (on top of functions, nodes and aria). */
  hide?: string[]
  /** Text inside the component, editable as "children". */
  children?: string
  /** Renders it; defaults to <Component {...props} />. */
  render?: (props: Props) => ReactNode
  component?: ComponentType<Props>
  /** Width of the preview's content, for fields. */
  width?: number
  /** On/off controls for things that aren't plain values, such as an icon,
   * and the code each one adds when on. */
  switches?: Record<string, string>
}

const icon = (name: string, size = 14) => (
  <MaskIcon src={`/dashboard/icons/${name}.svg`} size={size} />
)

const OPTIONS = [
  { value: 'lagos', label: 'Lagos' },
  { value: 'nairobi', label: 'Nairobi' },
  { value: 'london', label: 'London' },
]

const FILES: UploadedFile[] = [
  { id: '1', name: 'Resume.pdf', type: 'pdf' },
  { id: '2', name: 'Cover letter.docx', type: 'word' },
]

function DateInputDemo(props: Props) {
  const [value, setValue] = useState(EMPTY_DATE)
  return <DateInput {...(props as { label: string })} value={value} onChange={setValue} />
}

function FileUploadDemo({ showFiles, ...props }: Props) {
  const [files, setFiles] = useState(FILES)
  return (
    <FileUpload
      {...props}
      files={showFiles ? files : []}
      onRemoveFile={(id) => setFiles((all) => all.filter((f) => f.id !== id))}
      onDownloadFile={(id) => {
        const file = files.find((f) => f.id === id)
        if (file) downloadSample(file.name)
      }}
    />
  )
}

const RANGES = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
]

function SegmentedControlDemo(props: Props) {
  const [value, setValue] = useState('week')
  return (
    <SegmentedControl
      {...props}
      aria-label="Calendar range"
      options={RANGES}
      value={value}
      onValueChange={setValue}
    />
  )
}

function ModalDemo(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="md" onClick={() => setOpen(true)}>
        Open modal
      </Button>
      <Modal {...(props as unknown as ModalProps)} open={open} onClose={() => setOpen(false)}>
        <p className="-my-[5px] text-body-s leading-19_5 font-medium text-text-secondary">
          The job listing will be unpublished from job boards and moved to draft immediately.
        </p>
        <ModalActions>
          <Button size="md" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button size="md" accent="blue" onClick={() => setOpen(false)}>
            Draft
          </Button>
        </ModalActions>
      </Modal>
    </>
  )
}

const as = (c: unknown) => c as ComponentType<Props>

const ENTRIES: PlaygroundEntry[] = [
  {
    name: 'Button',
    group: 'Buttons',
    importFrom: '@/components/ui/button',
    component: as(Button),
    children: 'Save changes',
    switches: {
      iconPrefix: 'iconPrefix={<MaskIcon src="/dashboard/icons/plus-solid.svg" size={14} />}',
      iconSuffix:
        'iconSuffix={<MaskIcon src="/dashboard/icons/chevron-down-solid.svg" size={14} />}',
    },
    render: (p) => (
      <Button
        {...p}
        iconPrefix={p.iconPrefix ? icon('plus-solid') : undefined}
        iconSuffix={p.iconSuffix ? icon('chevron-down-solid') : undefined}
      />
    ),
  },
  {
    name: 'IconButton',
    group: 'Buttons',
    importFrom: '@/components/ui/button',
    defaults: { 'aria-label': 'Add' },
    render: (p) => <IconButton {...p} aria-label="Add" icon={icon('plus-solid')} />,
  },
  {
    name: 'TextButton',
    group: 'Buttons',
    importFrom: '@/components/ui/button',
    component: as(TextButton),
    children: 'View all',
  },
  {
    name: 'FlowButton',
    group: 'Buttons',
    importFrom: '@/components/ui/button',
    component: as(FlowButton),
    children: 'Next',
  },
  {
    name: 'LabelButton',
    group: 'Buttons',
    importFrom: '@/components/ui/button',
    component: as(LabelButton),
    children: 'Remote',
  },
  {
    name: 'Checkbox',
    group: 'Selection controls',
    importFrom: '@/components/ui/selection-controls',
    component: as(Checkbox),
    defaults: { label: 'Send me updates' },
    hide: ['checked'],
  },
  {
    name: 'RadioButton',
    group: 'Selection controls',
    importFrom: '@/components/ui/selection-controls',
    component: as(RadioButton),
    defaults: { label: 'Full time' },
  },
  {
    name: 'Toggle',
    group: 'Selection controls',
    importFrom: '@/components/ui/selection-controls',
    defaults: { 'aria-label': 'Notifications' },
    hide: ['toggled'],
    render: (p) => <Toggle {...p} aria-label="Notifications" />,
  },
  {
    name: 'Tag',
    group: 'Tags',
    importFrom: '@/components/ui/tags',
    component: as(Tag),
    defaults: { label: 'Interviewing', color: 'blue' },
  },
  {
    name: 'Chip',
    group: 'Tags',
    importFrom: '@/components/ui/tags',
    component: as(Chip),
    defaults: { label: 'Design' },
    hide: ['icon'],
  },
  {
    name: 'StageChip',
    group: 'Tags',
    importFrom: '@/components/applications/stage-chip',
    component: as(StageChip),
    defaults: { kind: 'interview', name: 'Interview' },
  },
  {
    name: 'Avatar',
    group: 'Avatars',
    importFrom: '@/components/ui/avatar',
    component: as(Avatar),
    defaults: { text: 'Ada Obi', size: 32, src: '/dashboard/avatars/alice.png', countryCode: 'NG' },
    hide: ['icon'],
  },
  {
    name: 'AvatarStack',
    group: 'Avatars',
    importFrom: '@/components/ui/avatar',
    defaults: { size: 24, maxVisible: 3 },
    render: (p) => (
      <AvatarStack {...p}>
        {['Ada Obi', 'Kemi Bello', 'Sam Otieno', 'Lola Diaz', 'Tom Wu'].map((name) => (
          <Avatar key={name} text={name} />
        ))}
      </AvatarStack>
    ),
  },
  {
    name: 'TextInput',
    group: 'Inputs',
    importFrom: '@/components/ui/input',
    component: as(TextInput),
    defaults: { label: 'Full name', placeholder: 'Ada Obi', helperText: 'As on your passport' },
    hide: ['value', 'type'],
    width: 320,
  },
  {
    name: 'RichTextInput',
    group: 'Inputs',
    importFrom: '@/components/ui/rich-text-input',
    component: as(RichTextInput),
    defaults: { label: 'Job description', placeholder: 'Describe the role' },
    hide: ['value'],
    width: 380,
  },
  {
    name: 'OTPInput',
    group: 'Inputs',
    importFrom: '@/components/ui/otp-input',
    component: as(OTPInput),
    defaults: { label: 'Verification code' },
    hide: ['value'],
  },
  {
    name: 'InputCode',
    group: 'Inputs',
    importFrom: '@/components/ui/input-code',
    component: as(InputCode),
    defaults: { label: 'Webhook payload', defaultValue: '{\n  "role": "Designer"\n}' },
    hide: ['value'],
    width: 380,
  },
  {
    name: 'InputSelection',
    group: 'Inputs',
    importFrom: '@/components/ui/input-selection/input-selection',
    defaults: { label: 'City', placeholder: 'Pick a city' },
    hide: ['value', 'options'],
    render: (p) => <InputSelection {...p} options={OPTIONS} />,
    width: 320,
  },
  {
    name: 'SegmentedControl',
    group: 'Inputs',
    importFrom: '@/components/ui/segmented-control',
    hide: ['options', 'value'],
    render: (p) => <SegmentedControlDemo {...p} />,
  },
  {
    name: 'DateInput',
    group: 'Inputs',
    importFrom: '@/components/ui/input',
    defaults: { label: 'Start date' },
    hide: ['value', 'min'],
    render: (p) => <DateInputDemo {...p} />,
    width: 320,
  },
  {
    name: 'FileUpload',
    group: 'Inputs',
    importFrom: '@/components/ui/file-upload',
    defaults: { label: 'Supporting documents', fileType: 'document', maxSizeMb: 5 },
    switches: { showFiles: 'files={files}' },
    hide: ['files'],
    render: (p) => <FileUploadDemo {...p} />,
    width: 360,
  },
  {
    name: 'ImageUpload',
    group: 'Inputs',
    importFrom: '@/components/ui/file-upload',
    component: as(ImageUpload),
    defaults: { label: 'Company logo', maxSizeMb: 5 },
    hide: ['imageUrl', 'imageName', 'imageAlt'],
    width: 320,
  },
  {
    name: 'Slots',
    group: 'Surfaces',
    importFrom: '@/components/ui/slots',
    // Figma's own Slots example: 4px padding, rows touching.
    defaults: { padding: 'tight' },
    render: (p) => (
      <Slots {...p} className={p.scrollable ? 'h-[160px] w-[246px]' : 'w-[246px]'}>
        <ul className="flex flex-col">
          {['Edit role', 'Duplicate', 'Archive', 'Share', 'Move', 'Rename', 'Delete'].map((t) => (
            <ListItemDefault key={t} mainText={t} withIcon={false} />
          ))}
        </ul>
      </Slots>
    ),
  },
  {
    name: 'FloatingInput',
    group: 'Surfaces',
    importFrom: '@/components/ui/floating-input',
    hide: ['header', 'subHeader', 'search', 'listProps'],
    render: (p) => (
      <FloatingInput
        {...p}
        search={<FloatingInputSearch aria-label="Search actions" />}
        listProps={{ 'aria-label': 'Actions' }}
      >
        <FloatingInputSection title="Menu section Title">
          {['Edit role', 'Duplicate', 'Archive', 'Share', 'Move', 'Rename', 'Delete'].map((t) => (
            <ListItemDefault key={t} mainText={t} withIcon={false} />
          ))}
        </FloatingInputSection>
      </FloatingInput>
    ),
  },
  {
    name: 'FloatingInputSearch',
    group: 'Inputs',
    importFrom: '@/components/ui/floating-input',
    defaults: { 'aria-label': 'Search' },
    hide: ['state', 'button', 'chips'],
    render: (p) => (
      <div className="w-[246px] bg-bg-light">
        <FloatingInputSearch {...(p as { 'aria-label': string })} />
      </div>
    ),
  },
  {
    name: 'Modal',
    group: 'Surfaces',
    importFrom: '@/components/ui/modal',
    defaults: { title: 'Move to draft' },
    hide: ['open'],
    render: (p) => <ModalDemo {...p} />,
  },
  {
    name: 'ListItemDefault',
    group: 'Surfaces',
    importFrom: '@/components/ui/list',
    defaults: { mainText: 'Edit role', size: 32 },
    render: (p) => (
      <ul role="listbox" aria-label="Example" className="w-[246px]">
        <ListItemDefault
          {...(p as { mainText: string })}
          icon={<MaskIcon src="/dashboard/icons/pencil.svg" size={p.size === 24 ? 13 : 14} />}
        />
      </ul>
    ),
  },
  {
    name: 'ListItemWithIcon',
    group: 'Surfaces',
    importFrom: '@/components/ui/list',
    defaults: { mainText: 'List item', size: 32 },
    render: (p) => (
      <ul role="listbox" aria-label="Example" className="w-[246px]">
        <ListItemWithIcon {...(p as { mainText: string })} />
      </ul>
    ),
  },
  {
    name: 'ListItemSelected',
    group: 'Surfaces',
    importFrom: '@/components/ui/list',
    defaults: { mainText: 'List item', selected: true, size: 32 },
    render: (p) => (
      <ul role="listbox" aria-label="Example" className="w-[246px]">
        <ListItemSelected {...p} />
      </ul>
    ),
  },
  {
    name: 'ListItemMultiSelect',
    group: 'Surfaces',
    importFrom: '@/components/ui/list',
    defaults: { mainText: 'List item', selected: true, size: 32 },
    render: (p) => (
      <ul role="listbox" aria-label="Example" className="w-[246px]">
        <ListItemMultiSelect {...p} />
      </ul>
    ),
  },
  {
    name: 'ListItemRadioSelection',
    group: 'Surfaces',
    importFrom: '@/components/ui/list',
    component: as(ListItemRadioSelection),
    defaults: { label: 'Suggested Address', value: '12 Marina Road, Lagos', layout: 'inline' },
    width: 260,
  },
  {
    name: 'ListItemProd',
    group: 'Surfaces',
    importFrom: '@/components/ui/list',
    defaults: { title: '12 Allen Avenue', subText: 'Ikeja, Lagos', number: 1 },
    render: (p) => (
      <ul role="listbox" aria-label="Example" className="w-[252px]">
        <ListItemProd {...p} />
      </ul>
    ),
  },
  {
    name: 'ListItemCustomIllustration',
    group: 'Surfaces',
    importFrom: '@/components/ui/list',
    defaults: {
      title: 'Create with AI',
      subText: 'Describe the role and AI drafts it for you.',
      selected: true,
    },
    hide: ['illustration'],
    render: (p) => (
      <ul role="listbox" aria-label="Example" className="w-[458px] max-w-full">
        <ListItemCustomIllustration {...(p as { title: string })} />
      </ul>
    ),
  },
  {
    name: 'BannerSmall',
    group: 'Feedback',
    importFrom: '@/components/ui/banner',
    defaults: { state: 'info', outline: true, withButton: true, showCloseButton: false },
    children: 'Job reopened',
    component: as(BannerSmall),
  },
  {
    name: 'BannerLarge',
    group: 'Feedback',
    importFrom: '@/components/ui/banner',
    defaults: {
      state: 'success',
      title: 'Job assigned',
      subText: 'The Data Analyst role has been assigned to Alice',
    },
    component: as(BannerLarge),
  },
  {
    name: 'Notification',
    group: 'Feedback',
    importFrom: '@/components/ui/notification',
    defaults: { size: 'xlarge', color: 'red', count: 12 },
    component: as(Notification),
  },
  {
    name: 'Divider',
    group: 'Feedback',
    importFrom: '@/components/ui/notification',
    defaults: { width: 'medium', dashed: true },
    width: 240,
    component: as(Divider),
  },
  {
    name: 'Skeleton',
    group: 'Feedback',
    importFrom: '@/components/ui/skeleton',
    defaults: { className: 'h-[17px] w-[188px]' },
    component: as(Skeleton),
  },
  {
    name: 'NoMatches',
    group: 'Feedback',
    importFrom: '@/components/dashboard/no-matches',
    component: as(NoMatches),
    defaults: { noun: 'job', hidden: 16 },
  },
  {
    name: 'TabItem',
    group: 'Navigation',
    importFrom: '@/components/ui/tabs',
    defaults: { label: 'Drafts', count: 12, selected: true },
    // Standing on the bar's 0.5px hairline, as in a Tabs bar.
    render: (p) => (
      <div
        role="tablist"
        aria-label="Example"
        className="inline-flex shadow-[inset_0_-0.5px_0_0_var(--color-border-transparent-medium)]"
      >
        <TabItem {...(p as { label: string })} />
      </div>
    ),
  },
  {
    name: 'SidebarItem',
    group: 'Navigation',
    importFrom: '@/components/ui/sidebar',
    defaults: { label: 'Inbox', notificationCount: 12 },
    switches: { icon: 'icon={<MaskIcon src="/dashboard/icons/inbox-outline.svg" size={13} />}' },
    render: (p) => (
      <div className={p.collapsed ? 'w-[29px]' : 'w-[204px]'}>
        <SidebarItem {...p} icon={p.icon ? icon('inbox-outline', 13) : undefined} />
      </div>
    ),
  },
  {
    name: 'SidebarTitle',
    group: 'Navigation',
    importFrom: '@/components/ui/sidebar',
    component: as(SidebarTitle),
    defaults: { label: 'Hiring' },
    hide: ['controls'],
    width: 204,
  },
]

export { ENTRIES }
export type { PlaygroundEntry, Props }
