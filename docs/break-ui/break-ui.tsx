'use client'

// Dev-only worst-case page for every audited component (break-ui skill).
// The data enters through each component's own props; nothing here restyles a
// component. ?data=demo | worst | empty picks the dataset and survives reloads.
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState, type ReactNode } from 'react'

import {
  Avatar,
  AvatarStack,
  Button,
  Checkbox,
  Chip,
  DateInput,
  EMPTY_DATE,
  FileUpload,
  GroupInput,
  GroupInputField,
  GroupInputLeftCurrency,
  GroupInputRightText,
  InputCode,
  InputSelection,
  LabelButton,
  LabelWrapper,
  ListItemCheckMark,
  ListItemCustomIllustration,
  ListItemDefault,
  ListItemPicker,
  ListItemProd,
  ListItemRadioSelection,
  ListItemSelected,
  OTPInput,
  RadioButton,
  Tabs,
  Tag,
  TextButton,
  TextInput,
  Textarea,
  Toggle,
  getInitials,
} from '@/components/ui'
import { UserChip } from '@/components/ui/avatar'
import { BannerInfo, BannerLarge, BannerSmall } from '@/components/ui/banner'
import { EditableItem, EditableItemAdd, EditableItemList } from '@/components/ui/editable-item'
import { FilterSelection, FilteringItem } from '@/components/ui/filter'
import { MaskIcon } from '@/components/ui/icons'
import { ListItemPermission, ListItemToggle } from '@/components/ui/list'
import { Modal } from '@/components/ui/modal'
import { Notification } from '@/components/ui/notification'
import { PageTitle } from '@/components/ui/page-title'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Status } from '@/components/ui/status'
import { Tooltip } from '@/components/ui/tooltip'

type Dataset = 'demo' | 'worst' | 'empty'

const NAMES = {
  demo: ['Ada Obi', 'Tunde Bello', 'Kemi Ade'],
  worst: [
    'Christopher Alexander Montgomery III',
    '🦊 Fox',
    '王秀英',
    'María José de la Cruz y Fernández',
    '  Sam   Lee ',
    'dana',
    'Đặng Thị Ngọc Hân',
  ],
}
const EMAIL = 'bartholomew.fitzgerald@northwind-industries-holdings.example.com'
const LONG_TITLE = 'Senior Product Design Engineer, Platform Infrastructure'
const GERMAN = 'Benachrichtigungseinstellungen'
const FRENCH = 'Paramètres de confidentialité et de sécurité'
const LONG_TAG = 'customer-feedback-from-enterprise-onboarding'
const TAGS = [
  'design',
  'frontend',
  'q3',
  'urgent',
  'needs-review',
  'remote',
  'lagos',
  'contract',
  'visa',
  'part-time',
  'senior',
  'hybrid',
]
const ADDRESS = 'Flat 12B, Wiśniewska-Kowalczyk House, 1284 Ahmadu Bello Way'
const LONG_TEXT = `${'Responsible for the hiring pipeline across Lagos, Nairobi and London. '.repeat(18)}${EMAIL} https://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved`
const LONG_JSON = `{\n  "callback": "https://example.com/workspaces/acme/projects/q3-launch/hooks/9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f?token=eyJhbGciOiJIUzI1NiJ9",\n  "name": "${FRENCH}"\n}`

function Section({ name, width, children }: { name: string; width: number; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-[8px]">
      <h2 className="text-body-s font-medium text-text-secondary">
        {name} <span className="text-text-tertiary">· {width}px</span>
      </h2>
      <div data-break={name} style={{ width }} className="flex max-w-full flex-col gap-[8px]">
        {children}
      </div>
    </section>
  )
}

function Toggle3({ value, onChange }: { value: Dataset; onChange: (d: Dataset) => void }) {
  return (
    <div
      role="radiogroup"
      aria-label="Dataset"
      className="fixed bottom-[16px] left-1/2 z-50 flex -translate-x-1/2 gap-[2px] rounded-full bg-[#e5e5e5] p-[2px] font-sans text-[12px] text-[#111]"
    >
      {(['demo', 'worst', 'empty'] as const).map((d) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={value === d}
          onClick={() => onChange(d)}
          className={`rounded-full px-[12px] py-[4px] ${value === d ? 'bg-white shadow-sm' : ''}`}
        >
          {d === 'demo' ? 'Demo data' : d === 'worst' ? 'Worst case' : 'Empty'}
        </button>
      ))}
    </div>
  )
}

/** Editable item rows; keyed by dataset so switching resets them. */
function EditableRows({ initial }: { initial: string[] }) {
  const [rows, setRows] = useState(initial.map((text, id) => ({ id, text })))
  return (
    <div className="flex flex-col gap-[6px]">
      <EditableItemList
        items={rows}
        getKey={(row) => String(row.id)}
        onMove={(from, to) =>
          setRows((current) => {
            const next = [...current]
            const [row] = next.splice(from, 1)
            next.splice(to, 0, row!)
            return next
          })
        }
      >
        {(row, index, { handle, dragging }) => (
          <EditableItem
            label={`Option ${index + 1}`}
            value={row.text}
            placeholder={`Option ${index + 1}`}
            onChange={(event) =>
              setRows((current) =>
                current.map((r) => (r.id === row.id ? { ...r, text: event.target.value } : r)),
              )
            }
            state={dragging ? 'hover' : undefined}
            handle={{ ...handle, 'aria-label': `Move option ${index + 1}` }}
          />
        )}
      </EditableItemList>
      <EditableItemAdd
        onClick={() =>
          setRows((current) => [
            ...current,
            { id: Math.max(-1, ...current.map((r) => r.id)) + 1, text: '' },
          ])
        }
      />
    </div>
  )
}

function BreakUi() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const data = (params.get('data') as Dataset) || 'demo'
  const worst = data === 'worst'
  const empty = data === 'empty'
  const [tab, setTab] = useState('all')
  const [date, setDate] = useState(EMPTY_DATE)
  const [segment, setSegment] = useState('open')
  const [modal, setModal] = useState(false)
  const [toggled, setToggled] = useState(true)

  const label = (demo: string, bad: string) => (worst ? bad : demo)
  const names = worst ? NAMES.worst : NAMES.demo
  const tabs = empty
    ? []
    : worst
      ? [
          { key: 'all', label: 'All Job Listing', count: 1284 },
          { key: 'drafts', label: 'Drafts', count: 1 },
          { key: 'archived', label: 'Archived positions from previous years', count: 1000000 },
          { key: 'templates', label: 'Templates', count: 0 },
          { key: 'shared', label: GERMAN, count: 12 },
        ]
      : [
          { key: 'all', label: 'All Job Listing', count: 32 },
          { key: 'drafts', label: 'Drafts', count: 12 },
          { key: 'archived', label: 'Archived', count: 2 },
        ]
  const options = empty
    ? []
    : (worst
        ? [LONG_TITLE, GERMAN, FRENCH, EMAIL, ...TAGS]
        : ['Design', 'Engineering', 'Sales']
      ).map((o) => ({ value: o, label: o }))

  return (
    <div className="flex flex-col gap-[32px] pb-[96px]">
      <p className="text-body-s text-text-secondary">
        Dev only. Every audited component with {data} data, at the width it gets in the product.
      </p>

      <Section name="Button" width={200}>
        {/* A row of buttons wraps; each button stays inside the column. */}
        <div className="flex flex-wrap gap-[8px]">
          <Button>{label('Save', FRENCH)}</Button>
          <Button variant="secondary">{label('Cancel', GERMAN)}</Button>
        </div>
        <TextButton>{label('View job', EMAIL)}</TextButton>
        <LabelButton>{label('Remote', GERMAN)}</LabelButton>
      </Section>

      <Section name="Tag and Chip" width={320}>
        <div className="flex flex-wrap gap-[4px]">
          {empty ? null : worst ? (
            <>
              <Tag label={LONG_TAG} removable onRemove={() => undefined} />
              {TAGS.map((t) => (
                <Tag key={t} label={t} size="sm" />
              ))}
            </>
          ) : (
            <Tag label="Design" removable onRemove={() => undefined} />
          )}
        </div>
        {empty ? null : (
          <Chip label={label('Product designer', LONG_TAG)} removable onRemove={() => undefined} />
        )}
      </Section>

      <Section name="Avatar" width={320}>
        <div className="flex flex-wrap items-center gap-[8px]">
          {names.map((n) => (
            <span key={n} className="flex items-center gap-[4px]" data-initials={getInitials(n)}>
              <Avatar size={24} text={getInitials(n)} />
              <span className="text-body-xs text-text-secondary">{getInitials(n)}</span>
            </span>
          ))}
          <Avatar size={24} type="image" src="/does-not-exist.png" text="AO" alt="Ada Obi" />
        </div>
        <AvatarStack size={24} maxVisible={3}>
          {(empty
            ? []
            : worst
              ? Array.from({ length: 1284 }, (_, i) => NAMES.worst[i % 7]!)
              : names
          ).map((n, i) => (
            <Avatar key={i} size={24} text={getInitials(n)} />
          ))}
        </AvatarStack>
      </Section>

      <Section name="Text input" width={320}>
        <TextInput
          label={label('Email', `${GERMAN} ${FRENCH}`)}
          required
          showHelper
          helperText={label('We never share it.', `${FRENCH}. ${LONG_TITLE}. ${EMAIL}`)}
          defaultValue={empty ? '' : label('ada@acme.com', EMAIL)}
          placeholder={label('you@company.com', FRENCH)}
        />
        <TextInput
          label="Work email"
          errorText={worst ? `${EMAIL} isn't a valid address for ${LONG_TITLE}` : undefined}
          defaultValue={worst ? EMAIL : ''}
        />
      </Section>

      <Section name="Selection" width={320}>
        <InputSelection
          label={label('Department', LONG_TITLE)}
          options={options}
          placeholder="Pick one"
        />
        <InputSelection
          label="Skills"
          multiple
          withSelection
          options={options}
          defaultValue={empty ? [] : worst ? options.map((o) => o.value) : ['Design']}
        />
      </Section>

      <Section name="Date input" width={320}>
        <DateInput
          label={label('Start date', `${FRENCH} ${GERMAN}`)}
          value={date}
          onChange={setDate}
          errorText={worst ? `${LONG_TITLE} must start after ${EMAIL} confirms` : undefined}
        />
      </Section>

      <Section name="Text area" width={320}>
        <Textarea
          label="About"
          defaultValue={empty ? '' : worst ? LONG_TEXT : 'Hiring for two roles.'}
        />
      </Section>

      <Section name="Group input" width={320}>
        <GroupInput label={label('Salary', GERMAN)}>
          <GroupInputLeftCurrency value={label('USD', 'BTC-PERPETUAL')} />
          <GroupInputField defaultValue={worst ? '12345678901234567890' : empty ? '' : '85000'} />
        </GroupInput>
        <GroupInput label="Email">
          <GroupInputField position="left" defaultValue={worst ? 'bartholomew.fitzgerald' : ''} />
          <GroupInputRightText
            text={label('@acme.com', '@northwind-industries-holdings.example.com')}
          />
        </GroupInput>
      </Section>

      <Section name="OTP input" width={320}>
        <OTPInput label="Code" errorText={worst ? `${FRENCH}. ${EMAIL}` : undefined} />
      </Section>

      <Section name="Code input" width={320}>
        <InputCode
          label="Payload"
          defaultValue={empty ? '' : worst ? LONG_JSON : '{ "ok": true }'}
        />
      </Section>

      <Section name="File upload" width={320}>
        <FileUpload
          label="Documents"
          files={
            empty
              ? []
              : worst
                ? [
                    {
                      id: '1',
                      name: 'Q3 Board Deck — FINAL (revised) v12 [approved by legal].pdf',
                      type: 'pdf',
                    },
                    {
                      id: '2',
                      name: 'IMG_20250914_183022_HDR_portrait_edited_edited.HEIC',
                      type: 'image',
                      state: 'loading',
                      progress: 142,
                    },
                    { id: '3', name: `${GERMAN}${GERMAN}.xlsx`, type: 'excel', state: 'error' },
                    { id: '4', name: 'a.json', type: 'json' },
                  ]
                : [{ id: '1', name: 'offer-letter.pdf', type: 'pdf' }]
          }
        />
      </Section>

      <Section name="List items" width={252}>
        <ul role="listbox" aria-label="Rows" className="flex flex-col">
          <ListItemDefault
            mainText={label('Product', LONG_TITLE)}
            subText={label('12 roles', EMAIL)}
          />
          <ListItemDefault mainText={label('Design', 'J')} subText={label('4', '')} />
          <ListItemSelected
            type="tag"
            tagLabel={label('Design', LONG_TAG)}
            mainText={label('Team', GERMAN)}
            selected
          />
          <ListItemProd
            number={worst ? 1284 : 1}
            title={label('12 Allen Avenue', ADDRESS)}
            subText={label('Ikeja, Lagos', EMAIL)}
            showCheckMark
          />
          <ListItemPicker
            title={label('Company', GERMAN)}
            subText={label('Hire for a team', FRENCH)}
          />
        </ul>
        <ListItemRadioSelection
          label="Suggested Address:"
          value={label('12 Allen Avenue', ADDRESS)}
          labelIcon={<ListItemCheckMark />}
          selected
        />
        <ul role="listbox" aria-label="Start" className="w-[458px] max-w-full">
          <ListItemCustomIllustration
            title={label('Create with AI', `${LONG_TITLE} ${GERMAN}`)}
            subText={label('AI drafts it.', LONG_TEXT.slice(0, 220))}
            showTag
          />
        </ul>
      </Section>

      <Section name="Tabs" width={480}>
        <Tabs aria-label="Jobs" tabs={tabs} value={tab} onValueChange={setTab} />
      </Section>

      <Section name="Selection controls" width={240}>
        <Checkbox label={label('Remember me', `${FRENCH} ${GERMAN}`)} />
        <RadioButton label={label('Full time', EMAIL)} />
        <div className="flex items-center gap-[8px]">
          <Toggle aria-label="Notify" />
          <span className="text-body-s">{label('Notify me', GERMAN)}</span>
        </div>
        <LabelWrapper
          label={label('Job title', `${LONG_TITLE} ${GERMAN}`)}
          required
          subtext={worst ? EMAIL : undefined}
        />
      </Section>

      <Section name="Segmented control" width={320}>
        <SegmentedControl
          aria-label="Job status"
          options={[
            { key: 'open', label: 'Open', count: empty ? 0 : worst ? 1284 : 12 },
            {
              key: 'closed',
              label: label('Closed', FRENCH),
              count: empty ? 0 : worst ? 1000000 : 3,
            },
          ]}
          value={segment}
          onValueChange={setSegment}
        />
      </Section>

      <Section name="Filter and sort" width={360}>
        <FilteringItem
          aria-label="Created filter"
          removeLabel="Remove Created filter"
          onRemove={() => {}}
        >
          <FilterSelection
            kind="icon"
            hoverable={false}
            visual={<MaskIcon src="/dashboard/icons/plus-circle-solid.svg" size={14} />}
          >
            {label('Created', GERMAN)}
          </FilterSelection>
          <FilterSelection
            kind="avatar"
            visual={
              empty ? undefined : (
                <AvatarStack size={14} maxVisible={2}>
                  {(worst
                    ? Array.from({ length: 1284 }, (_, i) => NAMES.worst[i % 7]!)
                    : names
                  ).map((name, i) => (
                    <Avatar key={i} size={14} type="initials" circular text={getInitials(name)} />
                  ))}
                </AvatarStack>
              )
            }
          >
            {empty
              ? 'No one'
              : worst
                ? `${NAMES.worst[0]} and 1,283 others`
                : `${names[0]} and ${names.length - 1} others`}
          </FilterSelection>
        </FilteringItem>
      </Section>

      <Section name="Status" width={280}>
        <Status status="success">{label('Authorized to work', `${FRENCH} ${GERMAN}`)}</Status>
        <Status status="error">
          {label(
            'Company account is still unverified',
            `Company account is still unverified: ${EMAIL} hasn't confirmed`,
          )}
        </Status>
        <Status status="warning" size="small">
          {label('Not Compliant', GERMAN)}
        </Status>
      </Section>

      <Section name="Page title" width={480}>
        <PageTitle state="main">{label('Job creation', `${LONG_TITLE}, ${GERMAN}`)}</PageTitle>
        <PageTitle state="sub" as="h3">
          {label('Publish step', EMAIL)}
        </PageTitle>
      </Section>

      <Section name="User chip" width={240}>
        {names.slice(0, 2).map((name, i) => (
          <UserChip
            key={name}
            name={empty ? '' : name}
            subText={worst ? (i ? GERMAN : EMAIL) : empty ? undefined : 'Development'}
            order={i ? 'horizontal' : undefined}
            avatar={<Avatar size={24} circular type="initials" text={getInitials(name)} />}
            onClick={() => {}}
          />
        ))}
      </Section>

      <Section name="Tooltip" width={320}>
        <Tooltip size="large" direction="top" subText={label('Moved out of the pipeline', EMAIL)}>
          {label('Archived on 28 Nov', `Archived by ${NAMES.worst[0]} on 28 November`)}
        </Tooltip>
        <Tooltip direction="left">{label('Copy link', GERMAN)}</Tooltip>
      </Section>

      <Section name="Permission row" width={440}>
        {empty ? null : (
          <ul className="flex flex-col">
            {(worst
              ? [
                  { name: NAMES.worst[0], email: EMAIL, status: 'invited' as const },
                  { name: undefined, email: EMAIL, status: 'declined' as const },
                  { name: NAMES.worst[2], email: 'w@x.io', status: 'active' as const },
                ]
              : [
                  { name: 'Alice Okafor', email: 'alice@openhr.com', status: 'active' as const },
                  { name: undefined, email: 'tunde@openhr.com', status: 'invited' as const },
                ]
            ).map((person, i) => (
              <ListItemPermission
                key={i}
                name={person.name}
                email={person.email}
                avatar={
                  person.name ? (
                    <Avatar size={24} circular type="initials" text={getInitials(person.name)} />
                  ) : undefined
                }
                status={person.status}
                actionLabel={
                  person.status === 'declined'
                    ? 'Options'
                    : label('Manage', 'Verwalten und überprüfen')
                }
                onAction={() => {}}
              />
            ))}
          </ul>
        )}
      </Section>

      <Section name="Banner" width={360}>
        <BannerSmall state="success">{label('Changes saved', `${FRENCH}: ${EMAIL}`)}</BannerSmall>
        <BannerSmall state="info" showCloseButton={false} withButton onUndo={() => {}}>
          {label('Job reopened', `${LONG_TITLE} reopened`)}
        </BannerSmall>
        <BannerLarge
          title={label('Job assigned', GERMAN)}
          subText={label(
            'The Data Analyst role has been assigned to Alice',
            `The ${LONG_TITLE} role has been assigned to ${NAMES.worst[0]}`,
          )}
          topAction={{ label: 'View', onClick: () => {} }}
          onClose={() => {}}
          secondaryAction={{ label: label('Undo', 'Rückgängig machen'), onClick: () => {} }}
          primaryAction={{
            label: label('Open job', 'Stelle öffnen und bearbeiten'),
            onClick: () => {},
          }}
        />
        <BannerInfo
          title={label('EU Pay Transparency Directive', `${GERMAN} ${FRENCH}`)}
          body={label('A salary range must be disclosed.', LONG_TEXT.slice(0, 260))}
        />
      </Section>

      <Section name="Notification" width={160}>
        <div className="flex items-center gap-[8px]">
          <Notification withText size="xlarge" count={empty ? 0 : worst ? 1284 : 12} />
          <Notification withText plainText size="xlarge" count={empty ? 0 : worst ? 1 : 12} />
          <Notification withText size="large" count={empty ? 0 : worst ? 100 : 3} />
        </div>
      </Section>

      <Section name="Modal" width={240}>
        <Button variant="secondary" onClick={() => setModal(true)}>
          Open modal
        </Button>
        <Modal
          open={modal}
          title={label('Delete selection', `${LONG_TITLE}, ${GERMAN}`)}
          titleAccent="red"
          icon={<MaskIcon src="/dashboard/icons/trash-solid.svg" size={14} />}
          onClose={() => setModal(false)}
        >
          <p className="text-body-s text-text-secondary">
            {label('The selected jobs will be deleted.', `${EMAIL} ${LONG_TEXT.slice(0, 200)}`)}
          </p>
        </Modal>
      </Section>

      <Section name="Editable item" width={320}>
        <EditableRows
          key={data}
          initial={
            empty ? [] : worst ? [LONG_TITLE, '', EMAIL, 'J', GERMAN] : ['Full-time', 'Part-time']
          }
        />
      </Section>

      <Section name="Toggle row and label icon" width={252}>
        <ul className="flex flex-col">
          <ListItemToggle
            mainText={label('Notify me', `${FRENCH} ${GERMAN}`)}
            subText={worst ? EMAIL : undefined}
            togglePosition="left"
            checked={toggled}
            onChange={setToggled}
          />
        </ul>
        <LabelWrapper
          label={label('Password', `${LONG_TITLE} ${GERMAN}`)}
          icon={<MaskIcon src="/dashboard/icons/eye-outline.svg" size={14} />}
          required
        />
      </Section>

      <Toggle3
        value={data}
        onChange={(d) => router.replace(`${pathname}?data=${d}`, { scroll: false })}
      />
    </div>
  )
}

export { BreakUi }
