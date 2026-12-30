'use client'

import { useState, type ReactElement, type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Chip, Divider, TextButton } from '@/components/ui'
import {
  keywordMatches,
  roleDates,
  tenure,
  tenureText,
  type ParsedRole,
  type ParsedSchool,
} from '@/lib/applications/resume'
import { useJob, useParsedResume, useSkills } from '@/lib/queries'

/** Figma shows seven skills, then "+4 more…". */
const SKILLS_SHOWN = 7

/** Figma 10670:730257: 12px Body/xS/SemiBold (550) in text/primary. */
function Heading({ children }: { children: string }): ReactElement {
  return <h4 className="body-xs-semibold text-trim-cap text-text-primary">{children}</h4>
}

/** Figma's line between the parts: a 1px Divider with 10px clear above and below. */
function PartDivider(): ReactElement {
  return (
    <div className="py-[10px]" aria-hidden>
      <Divider />
    </div>
  )
}

/**
 * Figma 10670:730276: a 13px text/Tetiary icon, 8px to the name in Semibold
 * with its place 4px on, then the dates in 12px.
 */
function ItemHeader({
  icon,
  title,
  place,
  placeUrl,
  aside,
  asideTone = 'secondary',
}: {
  icon: string
  title: string
  place?: string
  placeUrl?: string
  aside?: string
  asideTone?: 'secondary' | 'tertiary'
}): ReactElement {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-[8px] gap-y-[6px]">
      <span className="inline-flex size-[13px] shrink-0 items-center justify-center text-text-tertiary">
        <DashboardIcon name={icon} size={13} />
      </span>
      <span className="flex min-w-0 items-center gap-[4px]">
        <span className="text-trim-cap text-body-s font-semibold text-text-primary">{title}</span>
        {place ? (
          placeUrl ? (
            // Figma draws a 12px Text button that underlines on hover.
            <TextButton size="sm" href={placeUrl} target="_blank" rel="noopener noreferrer">
              {place}
            </TextButton>
          ) : (
            <span className="text-trim-cap text-body-xs leading-19_2 text-text-primary">
              {place}
            </span>
          )
        ) : null}
      </span>
      {aside ? (
        <span
          className={`text-trim-cap text-body-xs leading-19_2 whitespace-nowrap ${asideTone === 'tertiary' ? 'text-text-tertiary' : 'text-text-secondary'}`}
        >
          {aside}
        </span>
      ) : null}
    </div>
  )
}

/** Figma's bullets: 13px, 19.5px in, 12px apart, 2px in from the header. */
function Bullets({ items }: { items: ReadonlyArray<string> }): ReactElement | null {
  if (items.length === 0) return null
  return (
    <ul className="flex flex-col gap-[12px] pl-[2px]">
      {items.map((item, index) => (
        <li
          key={`${index}-${item}`}
          className="ms-[19.5px] list-disc text-trim-cap-lines text-body-s leading-19_5 text-text-primary"
        >
          {item}
        </li>
      ))}
    </ul>
  )
}

function Role({ role, now }: { role: ParsedRole; now: Date }): ReactElement {
  return (
    // Figma 10670:730275: 8px above and below, 16px from the header to the bullets.
    <div className="flex flex-col gap-[16px] py-[8px]">
      <ItemHeader
        icon="building-office-2-solid"
        title={role.title}
        place={role.company}
        placeUrl={role.companyUrl}
        aside={roleDates(role, now)}
      />
      <Bullets items={role.highlights} />
    </div>
  )
}

function School({ school }: { school: ParsedSchool }): ReactElement {
  const years =
    school.startYear && school.endYear
      ? `${school.startYear} - ${school.endYear}`
      : String(school.endYear ?? school.startYear ?? '')
  return (
    // Figma 10670:730305: 10px from the header to the details.
    <div className="flex flex-col gap-[10px]">
      <ItemHeader
        icon="icon-academic-cap-solid"
        title={school.degree}
        place={school.school}
        placeUrl={school.schoolUrl}
        aside={years}
        asideTone="tertiary"
      />
      <Bullets items={school.details} />
    </div>
  )
}

/** Figma 10670:730319: a group of chips under its header, 16px apart, 8px above and below. */
function ChipGroup({
  icon,
  title,
  count,
  children,
}: {
  icon: string
  title: string
  count: string
  children: ReactNode
}): ReactElement {
  return (
    <div className="flex flex-col gap-[16px] py-[8px]">
      <ItemHeader icon={icon} title={title} aside={count} />
      <div className="flex flex-wrap items-center gap-[8px] py-[8px] pl-[2px]">{children}</div>
    </div>
  )
}

interface ParsedResumeViewProps {
  jobId: string
  appId: string
}

/**
 * Figma's Parsed resume (10670:730212): Summary, Work Experience with the
 * three tenure numbers, Education, then Skills and languages, a divider
 * between each. Skills that are among the job's keywords are green with a
 * check. Not in the API yet: the mock sends it; elsewhere there's none.
 */
function ParsedResumeView({ jobId, appId }: ParsedResumeViewProps): ReactElement {
  const parsed = useParsedResume(jobId, appId)
  const job = useJob(jobId)
  const catalogue = useSkills()
  const [allSkills, setAllSkills] = useState(false)
  const [now] = useState(() => new Date())

  if (parsed.isPending) {
    // Held back 200ms, so a quick answer doesn't flash it.
    return (
      <p className="text-body-s text-text-tertiary transition-opacity delay-200 duration-100 ease-out-strong starting:opacity-0">
        Loading…
      </p>
    )
  }
  const resume = parsed.data
  if (!resume) {
    // Not in Figma, which only draws a resume that was read.
    return (
      <p className="text-body-s text-text-tertiary">
        There&apos;s no parsed version of this resume yet.
      </p>
    )
  }

  // The job's keywords: their names, or the catalogue's name for their id.
  const keywords = (job.data?.skills ?? []).flatMap((skill) => {
    const name =
      skill.name ??
      skill.custom_label ??
      catalogue.data?.find((item) => item.id === skill.skill_id)?.name
    return name ? [name] : []
  })
  const { matched, count } = keywordMatches(resume.skills, keywords)
  const stats = tenure(resume.experience, now)
  const skills = allSkills ? resume.skills : resume.skills.slice(0, SKILLS_SHOWN)
  const hidden = resume.skills.length - skills.length

  const parts: ReactNode[] = []
  if (resume.summary) {
    parts.push(
      // Figma 10670:730256: the title 20px over the text.
      <section key="summary" className="flex flex-col gap-[20px]">
        <Heading>Summary</Heading>
        <p className="text-trim-cap-lines text-body-s leading-19_5 text-text-primary">
          {resume.summary}
        </p>
      </section>,
    )
  }
  if (resume.experience.length > 0) {
    parts.push(
      // Figma 10670:730261: title, numbers and roles 32px apart.
      <section key="experience" className="flex flex-col gap-[32px]">
        <Heading>Work Experience</Heading>
        {/* Figma 10670:730264: three 120px columns 10px apart; the label 12px over the number. */}
        <dl className="flex flex-wrap gap-[10px]">
          {[
            ['Average tenure', tenureText(stats.average)],
            ['Current tenure', stats.current === null ? '—' : tenureText(stats.current)],
            ['Total experience', tenureText(stats.total)],
          ].map(([label, value]) => (
            <div key={label} className="flex w-[120px] flex-col gap-[12px]">
              <dt className="text-trim-cap text-caption-m leading-17_6 font-medium text-text-tertiary">
                {label}
              </dt>
              <dd className="text-trim-cap text-body-s font-medium text-text-primary">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-[16px]">
          {resume.experience.map((role, index) => (
            <Role key={`${index}-${role.title}`} role={role} now={now} />
          ))}
        </div>
      </section>,
    )
  }
  if (resume.education.length > 0) {
    parts.push(
      // Figma 10670:730302: the title 16px over the list, 2px in, 8px above
      // and below, 14px between schools.
      <section key="education" className="flex flex-col gap-[16px]">
        <Heading>Education</Heading>
        <div className="flex flex-col gap-[14px] py-[8px] pl-[2px]">
          {resume.education.map((school, index) => (
            <School key={`${index}-${school.degree}`} school={school} />
          ))}
        </div>
      </section>,
    )
  }
  if (resume.skills.length > 0 || resume.languages.length > 0) {
    parts.push(
      // Figma 10670:730316: the title 32px over the groups, 16px apart.
      <section key="skills" className="flex flex-col gap-[32px]">
        <Heading>Skills and languages</Heading>
        <div className="flex flex-col gap-[16px]">
          {resume.skills.length > 0 ? (
            <ChipGroup
              icon="wrench-screwdriver-solid"
              title="Skills and Keyword matches"
              // Figma's words. Without job keywords there's nothing to match.
              count={keywords.length ? `(${count} of ${keywords.length} job Keyword matched)` : ''}
            >
              {skills.map((skill) =>
                matched.has(skill) ? (
                  <Chip
                    key={skill}
                    label={skill}
                    fill="green"
                    withIcon
                    icon={
                      // Figma: a 12px check in the 14px slot.
                      <span className="inline-flex size-[14px] items-center justify-center text-text-primary">
                        <DashboardIcon name="check-solid" size={12} />
                      </span>
                    }
                    aria-label={`${skill}, matches the job`}
                  />
                ) : (
                  <Chip key={skill} label={skill} withIcon={false} />
                ),
              )}
              {hidden > 0 ? (
                // Not in Figma: what it shows. Here it shows the rest.
                <TextButton size="sm" wrapped underline="never" onClick={() => setAllSkills(true)}>
                  {`+${hidden} more…`}
                </TextButton>
              ) : null}
            </ChipGroup>
          ) : null}
          {resume.languages.length > 0 ? (
            <ChipGroup
              icon="language-outline"
              title="Languages"
              count={`(${resume.languages.length})`}
            >
              {resume.languages.map((language) => (
                <Chip key={language} label={language} withIcon={false} />
              ))}
            </ChipGroup>
          ) : null}
        </div>
      </section>,
    )
  }

  return (
    // Figma 10670:730255: the parts 20px apart, each divider among them.
    // Not in Figma: it fades in when it arrives.
    <div className="flex max-w-[700px] flex-col gap-[20px] transition-opacity duration-200 ease-out-strong starting:opacity-0">
      {parts.flatMap((part, index) =>
        index === 0 ? [part] : [<PartDivider key={`divider-${index}`} />, part],
      )}
    </div>
  )
}

export { ParsedResumeView }
