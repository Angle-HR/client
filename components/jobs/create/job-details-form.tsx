'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState, type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { AreaSearchField } from '@/components/jobs/create/area-search-field'
import { CreateTeamModal } from '@/components/jobs/create/create-team-modal'
import { DescriptionField } from '@/components/jobs/create/description-field'
import {
  Avatar,
  BannerInfo,
  Checkbox,
  Chip,
  DateInput,
  Divider,
  InputSelection,
  LabelButton,
  LabelWrapper,
  ListItemPicker,
  RadioButton,
  TextInput,
} from '@/components/ui'
import { toIsoDate } from '@/lib/jobs/actions'
import { apiMessage } from '@/lib/jobs/api'
import { flagCodeFor } from '@/lib/jobs/areas'
import {
  AREA_OPTIONS,
  CURRENCY_OPTIONS,
  LAWFUL_BASIS_OPTIONS,
  TIMEZONE_OFFSET_OPTIONS,
  formatAmount,
} from '@/lib/jobs/draft'
import { timezoneLabel } from '@/lib/jobs/draft-api'
import { payRulesFor } from '@/lib/jobs/pay-rules'
import { useDepartments, useHiringCatalog, useSkills, useTimezones } from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'
import { useCompanyAddress } from '@/lib/use-company-address'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { AiAccess, ConnectError } from '@/lib/jobs/ai-description'
import type {
  DraftErrors,
  HiringArea,
  JobDraft,
  LawfulBasis,
  PayPeriod,
  TravelFrequency,
} from '@/lib/jobs/draft'
import type { JobEmploymentType, JobWorkplace } from '@/lib/jobs/types'

/**
 * The fields of the "Job details" step. Figma: 8973:613907.
 *
 * The form is a 613px column; each section's tips sit in a 277px card to its
 * right, which only has room at wider windows.
 */

interface JobDetailsFormProps {
  draft: JobDraft
  errors: DraftErrors
  onChange: (patch: Partial<JobDraft>) => void
  /** The company's country (ISO), for a company address that doesn't name one. */
  companyCountry?: string
  /** What this person may do with AI, and the workspace an AI app connects to. */
  ai: {
    access: AiAccess
    onAccessChange: (access: AiAccess) => void
    workspace: string
    connectError?: ConnectError
  }
  onToast: (toast: Omit<JobToastState, 'id'>) => void
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="flex h-[7px] items-center text-caption-s leading-none font-semibold text-text-secondary uppercase">
      {children}
    </h2>
  )
}

/**
 * The design's section rule (Figma 8973:613924): a padded Divider, 4px tall,
 * with a 0.5px line 2px down. `dashed` is the rule inside Location &
 * workspace (8973:613959), 2px on, 2px off.
 * Figma oddity: the line is unbound black 6%, border/notification's value,
 * not the .5px Divider's border/transparent/medium (black 8%). The token
 * gives the same colour and keeps it visible in dark.
 */
function SectionRule({ dashed = false }: { dashed?: boolean }) {
  return (
    <Divider
      width="hairline"
      padded
      dashed={dashed}
      className="[&>svg]:stroke-border-notification"
    />
  )
}

/**
 * A hint card beside a section's fields, centred on them as in Figma (every
 * tip in 8973:613907 sits halfway down its fields). Put it last inside a
 * `relative` wrapper around the fields, so it follows them as they grow (the
 * description editor resizes). Its place and width are in rem (676px =
 * 42.25rem, 277px = 17.3125rem), so from 1600px wide it moves with the page's
 * grown spacing.
 * Not in Figma, which draws every tip at once (the user's call, 22 Dec): a tip
 * shows only while the pointer is on its section (TIP_SECTION). Screens with no
 * hover, such as a tablet, keep them showing, and screen readers always read them.
 * It only fades, slowly, and after a short wait, so passing over a section on
 * the way to another doesn't flash its tip.
 */
function Tips({ children }: { children: ReactNode }) {
  return (
    <aside className="absolute top-1/2 left-[42.25rem] hidden w-[17.3125rem] -translate-y-1/2 flex-col gap-[14px] p-[10px] pointer-events-none opacity-0 transition-opacity duration-200 ease-[ease] group-hover/tips:opacity-100 group-hover/tips:delay-100 group-hover/tips:duration-300 min-[1240px]:flex [@media(hover:none)]:opacity-100">
      <span className="flex h-[10px] items-center gap-[4px] text-body-xs leading-none font-medium-550 text-text-secondary">
        <DashboardIcon name="light-bulb-outline" size={10} />
        Tips
      </span>
      <p className="-my-[5px] text-body-xs leading-19_2 text-text-secondary">{children}</p>
    </aside>
  )
}

/**
 * A section with a tip. Where tips show (1240px up), it reaches out to the rules
 * above and below, over the form's 44px gaps, so the whole section is the hover
 * area and the layout stays the same.
 */
const TIP_SECTION =
  'group/tips relative flex flex-col gap-24 min-[1240px]:-my-44 min-[1240px]:py-44'

/** A labelled group of controls that is not a single input. */
function Group({
  label,
  gapClass = 'gap-[13px]',
  children,
}: {
  label: string
  gapClass?: string
  children: ReactNode
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-col ${gapClass}`}>
      <LabelWrapper label={label} />
      {children}
    </div>
  )
}

const HIRING_AREAS: { value: HiringArea; label: string; icon: string }[] = [
  { value: 'anywhere', label: 'Anywhere', icon: 'globe-alt-solid' },
  { value: 'area', label: 'Specific area', icon: 'location-pin-solid' },
  { value: 'timezone', label: 'Specific timezone', icon: 'clock-solid' },
]

const WORKPLACES: { value: JobWorkplace; label: string; icon: string }[] = [
  { value: 'On-site', label: 'Onsite', icon: 'building-office-2-outline' },
  { value: 'Hybrid', label: 'Hybrid', icon: 'hybrid-outline' },
  { value: 'Remote', label: 'Remote', icon: 'remote-outline' },
]

const TRAVEL: { value: TravelFrequency; label: string }[] = [
  { value: 'never', label: 'Never' },
  { value: 'few', label: 'A few times per year' },
  { value: 'monthly', label: 'Every month' },
]

const EMPLOYMENT_TYPES: { value: JobEmploymentType; label: string }[] = [
  { value: 'Full-time', label: 'Full time' },
  { value: 'Part-time', label: 'Part time' },
  { value: 'Contract', label: 'Freelance/Contract' },
]

const PAY_PERIODS: { value: PayPeriod; label: string }[] = [
  { value: 'hourly', label: 'Hourly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'annually', label: 'Annually' },
]

/**
 * Rows of fields side by side. Not in Figma, which is only drawn 693px wide:
 * on a narrower column the fields shrink towards their minimum, then the last
 * ones move to a new line, 24px under (the gap between fields stacked in a
 * section), instead of running past the form.
 */
const WRAP_ROW = 'flex flex-wrap items-start gap-x-16 gap-y-24'

/**
 * Currency, minimum and maximum: they start at 8rem and grow to Figma's 194px,
 * so they shrink before they wrap (flex-wrap breaks lines on the start size).
 */
const PAY_FIELD = 'min-w-0 max-w-[194px] flex-[1_1_8rem]'

const named = (items: { name?: string }[] | undefined) =>
  (items ?? []).flatMap((item) => (item.name ? [{ value: item.name, label: item.name }] : []))

const single = (value: string | string[]) => (Array.isArray(value) ? (value[0] ?? '') : value)
const many = (value: string | string[]) => (Array.isArray(value) ? value : [value])

const flagFor = (area: string) =>
  AREA_OPTIONS.find((option) => option.value === area)?.flag ?? flagCodeFor(area)

/** A round 14px flag, as the area options and chips show one. */
function AreaFlag({ area }: { area: string }) {
  const flag = flagFor(area)
  if (!flag) return null
  return <Avatar size={14} type="country" countryCode={flag} aria-hidden="true" />
}

function JobDetailsForm({
  draft,
  errors,
  onChange,
  companyCountry,
  ai,
  onToast,
}: JobDetailsFormProps) {
  const queryClient = useQueryClient()
  const departments = useDepartments().data
  const catalog = useHiringCatalog().data
  const timezones = useTimezones().data
  const skills = useSkills().data
  // Empty when the company has no address saved, and while it loads.
  const companyAddress = useCompanyAddress() ?? ''
  const payRules = payRulesFor(draft, { companyAddress, companyCountry })
  const [creatingTeam, setCreatingTeam] = useState(false)
  const teamNames = named(departments).map((team) => team.value)
  // A job being edited may belong to a team this list does not know yet.
  if (draft.team && !teamNames.includes(draft.team)) teamNames.push(draft.team)

  const timezoneOptions = useMemo(() => {
    const today = new Date()
    return (timezones ?? []).flatMap((zone) =>
      zone.name
        ? [{ value: zone.name, label: timezoneLabel(zone, today), keywords: zone.name }]
        : [],
    )
  }, [timezones])
  // The API's currencies, with the design's label where it has one.
  const currencyOptions = (catalog?.currencies ?? []).map(
    (code) =>
      CURRENCY_OPTIONS.find((option) => option.value === code) ?? { value: code, label: code },
  )

  async function createTeam(name: string) {
    try {
      const created = await requests.createDepartment(name)
      await queryClient.invalidateQueries({ queryKey: queryKeys.departments })
      onChange({ team: created.name ?? name })
      setCreatingTeam(false)
    } catch (error) {
      setCreatingTeam(false)
      onToast({ kind: 'error', message: apiMessage(error) })
    }
  }

  function setAreas(areas: string[]) {
    // Removing the company address's chip also unticks "Same as company address".
    const dropped = Boolean(companyAddress) && !areas.includes(companyAddress)
    onChange(dropped ? { areas, sameAsCompanyAddress: false } : { areas })
  }

  /** Ticking adds the company's address as a chosen place; unticking takes it away. */
  function setSameAsCompanyAddress(same: boolean) {
    const others = draft.areas.filter((area) => area !== companyAddress)
    onChange({
      sameAsCompanyAddress: same,
      areas: same && companyAddress ? [companyAddress, ...others] : others,
    })
  }

  return (
    <>
      {creatingTeam ? (
        <CreateTeamModal
          existing={teamNames}
          onCreate={(name) => void createTeam(name)}
          onClose={() => setCreatingTeam(false)}
        />
      ) : null}
      <section className={TIP_SECTION}>
        <SectionTitle>Job title &amp; Department</SectionTitle>
        <div className="relative flex flex-col">
          <div className="flex flex-col gap-24">
            <TextInput
              label="Job title"
              placeholder="e.g. Product designer"
              value={draft.title}
              onChange={(event) => onChange({ title: event.target.value })}
              showHelper
              helperText="No special characters, 70 characters max."
              errorText={errors.title}
            />
            <div className={WRAP_ROW}>
              <div className="min-w-[10rem] flex-1">
                <InputSelection
                  label="Team/Department"
                  placeholder="Select a team"
                  options={teamNames.map((team) => ({ value: team, label: team }))}
                  value={draft.team}
                  onChange={(value) => onChange({ team: single(value) })}
                  errorText={errors.team}
                  footerAction={{
                    label: 'Create new team',
                    icon: <DashboardIcon name="plus-circle-solid" size={14} />,
                    onClick: () => setCreatingTeam(true),
                  }}
                />
              </div>
              {/* Dates can be typed straight in; past dates are rejected. */}
              <DateInput
                label="Job closing date"
                value={draft.closingDate}
                onChange={(closingDate) => onChange({ closingDate })}
                errorText={errors.closingDate}
                min={toIsoDate(new Date())}
                className="min-w-0 flex-[1_1_10rem] max-w-[182px]"
              />
              <div className="w-[100px] shrink-0">
                <TextInput
                  label="Job ID"
                  placeholder="JB-01"
                  value={draft.jobId}
                  onChange={(event) => onChange({ jobId: event.target.value })}
                />
              </div>
            </div>
          </div>
          <Tips>
            Use a common job title for better search visibility, hire for one role at a time,
            &quot;Hunter&quot; not &quot;Hunters&quot;.
          </Tips>
        </div>
      </section>

      <SectionRule />

      <section className={TIP_SECTION}>
        <SectionTitle>Location &amp; Workspace</SectionTitle>
        <div className="relative flex flex-col">
          <div className="flex flex-col gap-24">
            <Group label="Where are you hiring ?" gapClass="gap-[11px]">
              <div
                role="radiogroup"
                aria-label="Where are you hiring ?"
                className="flex flex-wrap gap-[8px]"
              >
                {HIRING_AREAS.map((area) => (
                  <ListItemPicker
                    key={area.value}
                    title={area.label}
                    icon={<DashboardIcon name={area.icon} size={17} />}
                    selected={draft.hiringArea === area.value}
                    onClick={() => onChange({ hiringArea: area.value })}
                  />
                ))}
              </div>
            </Group>

            <div className="flex flex-col gap-[20px]">
              {draft.hiringArea === 'anywhere' ? (
                <p className="flex h-[9px] items-center text-body-xs leading-none font-medium text-text-secondary">
                  Anywhere covers the UK, EU, US, India, Kenya and Nigeria.
                </p>
              ) : null}

              {draft.hiringArea === 'area' ? (
                <>
                  {/* Chosen places sit under the field as chips, so the field
                    itself stays a search box. */}
                  {/* The key empties a half-typed search when the field locks. */}
                  <AreaSearchField
                    key={draft.sameAsCompanyAddress ? 'locked' : 'open'}
                    disabled={draft.sameAsCompanyAddress}
                    chosen={draft.areas}
                    onSelect={(place) => setAreas([...draft.areas, place])}
                  />
                  {draft.areas.length > 0 ? (
                    <div className="flex flex-wrap gap-[6px]">
                      {draft.areas.map((area) => (
                        <Chip
                          key={area}
                          label={area}
                          icon={<AreaFlag area={area} />}
                          withIcon={Boolean(flagFor(area))}
                          removable
                          onRemove={() => setAreas(draft.areas.filter((item) => item !== area))}
                        />
                      ))}
                    </div>
                  ) : null}
                </>
              ) : null}

              {draft.hiringArea === 'timezone' ? (
                <div className={WRAP_ROW}>
                  <div className="min-w-[12rem] flex-1">
                    <InputSelection
                      label="Select a timezone"
                      placeholder="Search for a timezone"
                      options={timezoneOptions}
                      searchable
                      value={draft.timezone}
                      onChange={(value) => onChange({ timezone: single(value) })}
                    />
                  </div>
                  <div className="min-w-0 max-w-[197px] flex-[1_1_9rem]">
                    <InputSelection
                      label="Timezone offset"
                      placeholder="Select"
                      options={TIMEZONE_OFFSET_OPTIONS}
                      value={draft.timezoneOffset}
                      onChange={(value) => onChange({ timezoneOffset: single(value) })}
                    />
                  </div>
                </div>
              ) : null}

              <div className="flex flex-col gap-[8px]">
                {/* Not offered when the company has no address saved (not in Figma):
                    there would be no place to save, and the API refuses that. */}
                {draft.hiringArea === 'area' && (companyAddress || draft.sameAsCompanyAddress) ? (
                  <Checkbox
                    size="sm"
                    label="Same as company address"
                    checked={draft.sameAsCompanyAddress}
                    onChange={(event) => setSameAsCompanyAddress(event.target.checked)}
                  />
                ) : null}
                <Checkbox
                  size="sm"
                  label="Show on career page"
                  checked={draft.showLocationOnCareerPage}
                  onChange={(event) => onChange({ showLocationOnCareerPage: event.target.checked })}
                />
              </div>
            </div>

            <SectionRule dashed />

            <Group label="Workplace type">
              <div className="flex flex-wrap gap-[8px]">
                {WORKPLACES.map((workplace) => (
                  <LabelButton
                    key={workplace.value}
                    selected={draft.workplace === workplace.value}
                    iconLeft={<DashboardIcon name={workplace.icon} size={14} />}
                    aria-pressed={draft.workplace === workplace.value}
                    onClick={() => onChange({ workplace: workplace.value })}
                  >
                    {workplace.label}
                  </LabelButton>
                ))}
              </div>
            </Group>

            <Group label="How often is travel required?">
              <div className="flex flex-col gap-[8px]">
                {TRAVEL.map((travel) => (
                  <RadioButton
                    key={travel.value}
                    name="travel"
                    label={travel.label}
                    checked={draft.travel === travel.value}
                    onChange={() => onChange({ travel: travel.value })}
                  />
                ))}
              </div>
            </Group>

            <Group label="Will you sponsor work visas for this role?">
              <div className="flex flex-col gap-[8px]">
                <RadioButton
                  name="visa"
                  label="Yes, visa sponsorship is available"
                  checked={draft.visaSponsorship === 'yes'}
                  onChange={() => onChange({ visaSponsorship: 'yes' })}
                />
                <RadioButton
                  name="visa"
                  label="No, candidates must have the right to work"
                  checked={draft.visaSponsorship === 'no'}
                  onChange={() => onChange({ visaSponsorship: 'no' })}
                />
              </div>
            </Group>
          </div>
          <Tips>
            Not sure? Check your local immigration rules before enabling sponsorship requirements
            vary by country.
          </Tips>
        </div>
      </section>

      <SectionRule />

      <section className={TIP_SECTION}>
        <SectionTitle>Description</SectionTitle>
        <div className="relative flex flex-col">
          <DescriptionField
            value={draft.description}
            onChange={(description) => onChange({ description })}
            title={draft.title}
            team={draft.team}
            workspace={ai.workspace}
            access={ai.access}
            onAccessChange={ai.onAccessChange}
            connectError={ai.connectError}
            onToast={onToast}
          />
          <Tips>
            Describe the role, team, and skills. Use sections and lists. Don’t add an apply link,
            we&apos;ll add one automatically.
          </Tips>
        </div>
      </section>

      <SectionRule />

      <section className={TIP_SECTION}>
        <SectionTitle>Employment details</SectionTitle>
        <div className="relative flex flex-col">
          <div className="flex flex-col gap-24">
            <div className={WRAP_ROW}>
              {/* Halves, as the row under it, so the columns line up (the user's call, 31 Dec). */}
              <div className="min-w-[11rem] flex-1">
                <InputSelection
                  label="Industry"
                  placeholder="Select an industry"
                  options={named(catalog?.industries)}
                  searchable
                  allowCustom
                  value={draft.industry}
                  onChange={(value) => onChange({ industry: single(value) })}
                />
              </div>
              <div className="min-w-[11rem] flex-1">
                <Group label="Employment type">
                  <div className="flex flex-wrap gap-[6px]">
                    {EMPLOYMENT_TYPES.map((type) => (
                      <LabelButton
                        key={type.value}
                        selected={draft.employmentType === type.value}
                        aria-pressed={draft.employmentType === type.value}
                        onClick={() => onChange({ employmentType: type.value })}
                      >
                        {type.label}
                      </LabelButton>
                    ))}
                  </div>
                </Group>
              </div>
            </div>
            <div className={WRAP_ROW}>
              {/* Both lists are fixed: users can only pick from them. */}
              <div className="min-w-[11rem] flex-1">
                <InputSelection
                  label="Seniority Level"
                  placeholder="Select a level"
                  options={named(catalog?.seniority_levels)}
                  value={draft.seniority}
                  onChange={(value) => onChange({ seniority: single(value) })}
                />
              </div>
              <div className="min-w-[11rem] flex-1">
                <InputSelection
                  label="Years of Experience"
                  placeholder="Select a range"
                  options={named(catalog?.experience_ranges)}
                  value={draft.experience}
                  onChange={(value) => onChange({ experience: single(value) })}
                />
              </div>
            </div>
            <InputSelection
              label="Skills"
              placeholder="Add skills"
              options={named(skills)}
              multiple
              searchable
              allowCustom
              value={draft.skills}
              onChange={(value) => onChange({ skills: many(value) })}
              showHelper
              helperText="Add relevant to the jobs skills and keywords so candidates can find this role."
            />
          </div>
          <Tips>Add relevant Keywords to help candidates find this role, on job boards</Tips>
        </div>
      </section>

      <SectionRule />

      <section className="flex flex-col gap-24">
        <SectionTitle>Compensation</SectionTitle>
        <div className="flex flex-col gap-24">
          {/* The pay period sits in the pay type's row, under Employment type's
              column. Not in Figma, which has it under the amounts: the user's call,
              21 Dec and 31 Dec. Each half fits the pay types on one line, or they stack. */}
          <div className="flex flex-wrap items-center gap-x-16 gap-y-[14px]">
            <div
              role="radiogroup"
              aria-label="Pay type"
              className="flex min-w-[14.5rem] flex-1 flex-wrap gap-[8px]"
            >
              <RadioButton
                name="pay-type"
                label="Exact Amount"
                checked={draft.payType === 'exact'}
                onChange={() => onChange({ payType: 'exact' })}
              />
              <RadioButton
                name="pay-type"
                label="Pay range"
                checked={draft.payType === 'range'}
                onChange={() => onChange({ payType: 'range' })}
              />
            </div>
            <div
              role="group"
              aria-label="Pay period"
              className="flex min-w-[14.5rem] flex-1 flex-wrap gap-[6px]"
            >
              {PAY_PERIODS.map((period) => (
                <LabelButton
                  key={period.value}
                  selected={draft.payPeriod === period.value}
                  aria-pressed={draft.payPeriod === period.value}
                  onClick={() => onChange({ payPeriod: period.value })}
                >
                  {period.label}
                </LabelButton>
              ))}
            </div>
          </div>
          <div className={WRAP_ROW}>
            <div className={PAY_FIELD}>
              <InputSelection
                label="Currency"
                placeholder="Select Currency"
                options={currencyOptions}
                searchable
                value={draft.currency}
                onChange={(value) => onChange({ currency: single(value) })}
              />
            </div>
            <div className={PAY_FIELD}>
              <TextInput
                label={draft.payType === 'range' ? 'Minimum' : 'Pay amount'}
                placeholder="0"
                value={draft.payMin}
                onChange={(event) => onChange({ payMin: formatAmount(event.target.value) })}
                errorText={errors.pay}
              />
            </div>
            {/* An exact amount has no maximum: the field stays, switched off. */}
            <div className={PAY_FIELD}>
              <TextInput
                label="Maximum"
                placeholder={draft.payType === 'range' ? '0' : '-'}
                value={draft.payType === 'range' ? draft.payMax : ''}
                disabled={draft.payType !== 'range'}
                onChange={(event) => onChange({ payMax: formatAmount(event.target.value) })}
              />
            </div>
          </div>
          <Checkbox
            size="sm"
            label={
              payRules.some((rule) => rule.market === 'EU')
                ? 'Show on career page (Required in EU)'
                : 'Show on career page'
            }
            checked={draft.showPayOnCareerPage}
            onChange={(event) => onChange({ showPayOnCareerPage: event.target.checked })}
          />
        </div>
        {/* The rules where the job is, not always the EU's as in Figma (the user's call, 31 Dec). */}
        {payRules.length > 0 ? (
          <div className="flex flex-col gap-16">
            {payRules.map((rule) => (
              <BannerInfo
                key={rule.market}
                title={rule.title}
                body={rule.body}
                className="w-[24rem] max-w-full"
              />
            ))}
          </div>
        ) : null}
      </section>

      <SectionRule />

      <section className="relative flex flex-col gap-24">
        <SectionTitle>Data protection</SectionTitle>
        <div className="flex w-[24rem] max-w-full flex-col gap-16">
          <InputSelection
            label="Lawful basis for processing applications"
            placeholder="Select a basis"
            options={LAWFUL_BASIS_OPTIONS.map(({ value, label }) => ({ value, label }))}
            value={draft.lawfulBasis}
            onChange={(value) => onChange({ lawfulBasis: single(value) as LawfulBasis })}
            errorText={errors.lawfulBasis}
            helperText={
              LAWFUL_BASIS_OPTIONS.find((option) => option.value === draft.lawfulBasis)?.hint ??
              'Required before the job can be published.'
            }
          />
          {draft.lawfulBasis === 'legitimate_interests' ? (
            <TextInput
              label="Legitimate interests assessment reference"
              placeholder="Link or document reference"
              value={draft.liaReference}
              onChange={(event) => onChange({ liaReference: event.target.value })}
              errorText={errors.liaReference}
            />
          ) : null}
        </div>
      </section>
    </>
  )
}

export { JobDetailsForm, SectionRule }
