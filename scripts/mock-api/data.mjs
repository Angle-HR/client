/**
 * Sample data for the mock API (server.mjs). Shapes follow the Api* types in
 * lib/types.d.ts, lib/jobs/api-types.ts and lib/organization/api-types.ts.
 * Edit freely: the server copies this on start.
 */

import { makeApplications } from './applications.mjs'

const ME_ID = 'u-0000-me'

const days = (n) => new Date(Date.now() - n * 86_400_000).toISOString()
const ahead = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

export const me = {
  id: ME_ID,
  email: 'designer@example.test',
  email_verified: true,
  account_type: 'business',
  first_name: 'Jerry',
  last_name: 'Demo',
  legal_full_name: 'Jerry Demo',
  region: 'UK',
  totp_enabled: false,
  onboarding: {
    status: 'completed',
    current_step: 'done',
    completed_steps: ['verify_email', 'profile', 'identification_address', 'compliance'],
  },
  roles: ['owner'],
  permissions: ['*'],
  csrf_token: 'mock-csrf-token',
}

export const people = [
  {
    user_id: ME_ID,
    name: 'Jerry Demo',
    email: 'designer@example.test',
    roles: ['owner'],
    team: 'Design',
    timezone: 'Europe/London',
  },
  {
    user_id: 'u-alice',
    name: 'Alice Morgan',
    email: 'alice@example.test',
    roles: ['admin'],
    team: 'People',
    timezone: 'Europe/Dublin',
  },
  {
    user_id: 'u-bob',
    name: 'Bob Okafor',
    email: 'bob@example.test',
    roles: ['hiring_manager'],
    team: 'Engineering',
    timezone: 'Africa/Lagos',
  },
  {
    user_id: 'u-diana',
    name: 'Diana Reyes',
    email: 'diana@example.test',
    roles: ['recruiter'],
    team: 'Talent',
    timezone: 'America/New_York',
  },
  {
    user_id: 'u-lucas',
    name: 'Lucas Chen',
    email: 'lucas@example.test',
    roles: ['interviewer'],
    team: 'Engineering',
    timezone: 'Asia/Singapore',
  },
]

export const hiringMe = {
  user_id: ME_ID,
  company_name: 'Northwind Studio',
  /** Its careers page is /company/northwind-studio. */
  company_slug: 'northwind-studio',
  company_address: '1 Example Street, London, EC1A 1AA',
  // The demo user is the Founder (Tier 1). The names are the API's, as the
  // client reads them (job.edit.published shows Change closing date,
  // job.manage_any lets them act on any job's candidates and tags); the rest
  // come from the team's 7 Oct answers. Preview the other tiers in the client
  // with ?permissions=tier2 or tier3 on the jobs page.
  roles: ['founder'],
  permissions: [
    'job.view.all',
    'job.create',
    'job.edit.published',
    'job.publish.external',
    'job.status.change',
    'job.archive',
    'job.export',
    'job.manage_any',
    'member.invite',
    'member.role.assign',
    'member.remove',
  ],
}

export const departments = [
  { id: 'd-design', name: 'Design' },
  { id: 'd-eng', name: 'Engineering' },
  { id: 'd-ops', name: 'Operations' },
  { id: 'd-sales', name: 'Sales' },
]

const dept = (id) => departments.find((d) => d.id === id)?.name
const person = (id) => {
  const p = people.find((x) => x.user_id === id)
  return { user_id: p.user_id, name: p.name }
}

export function blankJob() {
  return {
    title: '',
    department_id: undefined,
    department_name: undefined,
    employment_type: 'full_time',
    workplace_type: 'hybrid',
    location_mode: 'markets',
    markets: ['UK'],
    managers: [],
    applicant_count: 0,
    new_applicant_count: 0,
    description_sections: {},
  }
}

function job(n, fields) {
  const id = `j-${String(n).padStart(3, '0')}`
  return {
    ...blankJob(),
    id,
    job_code: `JOB-${String(n).padStart(4, '0')}`,
    revision: 3,
    created_by: ME_ID,
    department_name: dept(fields.department_id),
    ...fields,
  }
}

export const jobs = [
  job(1, {
    title: 'Senior Product Designer',
    status: 'published',
    department_id: 'd-design',
    managers: [person('u-alice'), person(ME_ID)],
    applicant_count: 48,
    new_applicant_count: 6,
    created_at: days(30),
    updated_at: days(2),
    published_at: days(28),
    closing_date: ahead(14),
    // The keywords the Parsed resume matches skills against.
    skills: [
      'User research',
      'Prototyping',
      'Usability testing',
      'Wireframing',
      'Figma',
      'Accessibility',
      'Design systems',
      'Interaction design',
      'Visual design',
      'Workshops',
      'Presenting',
    ].map((name) => ({ name })),
  }),
  job(2, {
    title: 'Frontend Engineer',
    status: 'published',
    department_id: 'd-eng',
    workplace_type: 'remote',
    location_mode: 'anywhere',
    managers: [person('u-bob')],
    applicant_count: 112,
    new_applicant_count: 19,
    created_at: days(21),
    updated_at: days(1),
    published_at: days(20),
    closing_date: ahead(9),
  }),
  job(3, {
    title: 'Operations Coordinator',
    status: 'paused',
    department_id: 'd-ops',
    workplace_type: 'onsite',
    managers: [person('u-diana')],
    applicant_count: 23,
    new_applicant_count: 0,
    created_at: days(40),
    updated_at: days(5),
    published_at: days(38),
  }),
  job(4, {
    title: 'Account Executive',
    status: 'draft',
    department_id: 'd-sales',
    employment_type: 'full_time',
    managers: [person(ME_ID)],
    created_at: days(3),
    updated_at: days(0),
    current_step: 'application_form',
  }),
  job(5, {
    title: 'Design Intern',
    status: 'draft',
    department_id: 'd-design',
    employment_type: 'internship',
    created_at: days(1),
    updated_at: days(1),
    current_step: 'job_details',
  }),
  job(6, {
    title: 'Backend Engineer',
    status: 'closed',
    department_id: 'd-eng',
    workplace_type: 'remote',
    managers: [person('u-bob'), person('u-lucas')],
    applicant_count: 87,
    created_at: days(90),
    updated_at: days(45),
    published_at: days(88),
    closing_date: ahead(-45),
  }),
  job(7, {
    title: 'Office Manager',
    status: 'archived',
    department_id: 'd-ops',
    workplace_type: 'onsite',
    applicant_count: 12,
    created_at: days(200),
    updated_at: days(150),
    published_at: days(198),
  }),
]

// After Figma's templates list (8914:462970): three pinned, five others, most
// of them the demo user's, one pinned one Alice's, so deleting it is refused.
const template = (id, name, createdBy, pinned, useCount, usedDaysAgo, department, type) => ({
  id,
  name,
  kind: 'job_details',
  created_by: createdBy,
  pinned,
  use_count: useCount,
  last_used_at: days(usedDaysAgo),
  updated_at: days(usedDaysAgo + 5),
  payload: { department_id: department, employment_type: type, workplace_type: 'hybrid' },
})

/**
 * The questions a job's application form starts with, as `GET
 * /jobs/{id}/application-form` sends them: the same rows as
 * `defaultApplicationForm()` in lib/jobs/application-form.ts (a test keeps the
 * two the same).
 */
export function defaultFormQuestions() {
  const rows = [
    [
      'autofill-resume',
      'personal_information',
      'autofill_resume',
      'Autofill with resume',
      { system_key: 'autofill_resume' },
    ],
    [
      'full-name',
      'personal_information',
      'short_text',
      'Full name',
      { required: true, locked: true, system_key: 'full_name' },
    ],
    [
      'email-address',
      'personal_information',
      'email',
      'Email address',
      { required: true, locked: true, system_key: 'email' },
    ],
    ['location', 'personal_information', 'short_text', 'Location'],
    ['cv-resume', 'profile', 'file_upload', 'CV / Resume'],
    ['socials', 'profile', 'link', 'Socials - LinkedIn / Twitter'],
    ['portfolio', 'profile', 'link', 'Portfolio Link / Github'],
    [
      'right-to-work',
      'eligibility',
      'single_choice',
      'Right to work',
      {
        config: {
          options: [
            { id: 'opt-rtw-yes', label: 'Yes' },
            { id: 'opt-rtw-no', label: 'No, I will need sponsorship' },
          ],
        },
      },
    ],
    ['notice-period', 'eligibility', 'short_text', "What's your notice period?"],
    ['salary-expectations', 'eligibility', 'number', 'What are your salary expectations?'],
    [
      'screening-expectations',
      'screening',
      'long_text',
      'Describe a situation where you had to manage expectations fr...',
    ],
  ]
  return rows.map(([key, section, type, label, extra = {}], position) => ({
    id: `q-${key}`,
    section,
    position,
    type,
    label,
    description: '',
    required: false,
    locked: false,
    system_key: null,
    config: {},
    ...extra,
  }))
}

export const templates = [
  template('t-marketing', 'Marketing Specialist', 'u-alice', true, 27, 2, 'd-design', 'part_time'),
  template('t-design', 'Design role (UK)', ME_ID, true, 4, 3, 'd-design', 'full_time'),
  template('t-analyst', 'Data Analyst', ME_ID, true, 29, 9, 'd-design', 'part_time'),
  template('t-frontend', 'Frontend Developer', ME_ID, false, 5, 12, 'd-eng', 'full_time'),
  template('t-eng', 'Remote engineer', 'u-bob', false, 2, 20, 'd-eng', 'full_time'),
  template('t-content', 'Content Strategist', ME_ID, false, 4, 40, 'd-design', 'part_time'),
  template('t-software', 'Software Engineer', ME_ID, false, 7, 95, 'd-eng', 'full_time'),
  template('t-seo', 'SEO Specialist', 'u-diana', false, 4, 140, 'd-design', 'part_time'),
  template('t-graphic', 'Graphic Designer', ME_ID, false, 3, 220, 'd-design', 'contract'),
]

const opt = (value, label) => ({ value, label })

export const catalog = {
  currencies: ['GBP', 'EUR', 'USD'],
  employment_types: [
    opt('full_time', 'Full-time'),
    opt('part_time', 'Part-time'),
    opt('contract', 'Contract'),
    opt('internship', 'Internship'),
  ],
  workplace_types: [opt('onsite', 'On-site'), opt('hybrid', 'Hybrid'), opt('remote', 'Remote')],
  location_modes: [opt('markets', 'Specific countries'), opt('anywhere', 'Anywhere')],
  travel_frequencies: [
    opt('none', 'No travel'),
    opt('occasional', 'Occasional'),
    opt('frequent', 'Frequent'),
  ],
  visa_policies: [opt('not_offered', 'Not offered'), opt('offered', 'Offered')],
  pay_periods: [opt('year', 'Per year'), opt('month', 'Per month'), opt('hour', 'Per hour')],
  pay_types: [opt('range', 'Range'), opt('fixed', 'Fixed')],
  seniority_levels: [
    { id: 's-junior', name: 'Junior', slug: 'junior' },
    { id: 's-mid', name: 'Mid', slug: 'mid' },
    { id: 's-senior', name: 'Senior', slug: 'senior' },
    { id: 's-lead', name: 'Lead', slug: 'lead' },
  ],
  experience_ranges: [
    { id: 'e-0-2', name: '0–2 years', slug: '0-2' },
    { id: 'e-3-5', name: '3–5 years', slug: '3-5' },
    { id: 'e-5', name: '5+ years', slug: '5-plus' },
  ],
  industries: [
    { id: 'i-software', name: 'Software', slug: 'software' },
    { id: 'i-retail', name: 'Retail', slug: 'retail' },
  ],
  markets: [
    { code: 'UK', name: 'United Kingdom', is_open: true, currencies: ['GBP'] },
    { code: 'EU', name: 'European Union', is_open: true, currencies: ['EUR'] },
  ],
  max_title_length: 120,
}

export const verification = {
  kind: 'business',
  status: 'verified',
  display: 'verified',
  tier: 1,
  country_code: 'GB',
  can_publish: true,
  can_retry: false,
  registry_name: 'NORTHWIND STUDIO LTD',
  registered_address: '1 Example Street, London, EC1A 1AA',
  verified_at: days(60),
}

/** The countries sign-up offers, and the answers this company gave there. */
export const countries = [
  { id: 'c-uk', name: 'United Kingdom', slug: 'united-kingdom', region: 'uk', icon_key: 'flag-uk' },
  { id: 'c-eu', name: 'European Union', slug: 'european-union', region: 'eu', icon_key: 'flag-eu' },
  { id: 'c-de', name: 'Germany', slug: 'germany', region: 'eu', icon_key: 'flag-de' },
]

export const onboardingStatus = {
  status: 'completed',
  account_type: 'business',
  current_step: 'done',
  profile: {
    account_type: 'business',
    legal_business_name: 'Northwind Studio Ltd',
    legal_full_name: 'Jerry Demo',
    country_id: 'c-uk',
  },
  address: {
    country_id: 'c-uk',
    entry_mode: 'search',
    line_1: '1 Example Street',
    city: 'London',
    post_code: 'EC1A 1AA',
    formatted_address: '1 Example Street, London, EC1A 1AA',
    identification: { registration_number: '12345678' },
  },
}

export const companySetup = {
  dpa_version: '2026-01',
  dpa_accepted: true,
  dpa_accepted_at: days(60),
  automated_screening_enabled: false,
  dpia_version: 0,
  privacy_contact_email: 'privacy@example.test',
  kyb_status: 'verified',
}

const stage = (key, name, position, final = false) => ({
  id: `st-${key}`,
  key,
  name,
  kind: key,
  position,
  count: 0,
  final,
})

export const stages = [
  stage('applied', 'Applied', 0),
  stage('shortlisted', 'Shortlisted', 1),
  stage('interview', 'Interview', 2),
  stage('offer', 'Offer', 3),
  stage('hired', 'Hired', 4, true),
  stage('disqualified', 'Disqualified', 5, true),
]

export const tags = [
  { id: 'tag-strong', name: 'Strong portfolio', color: 'green' },
  { id: 'tag-referral', name: 'Referral', color: 'blue' },
  {
    id: 'tag-visa',
    // MOCK_DATA=worst: a long tag name, as a team writes them.
    name:
      process.env.MOCK_DATA === 'worst'
        ? 'Needs visa sponsorship — check with legal first'
        : 'Needs visa',
    color: 'orange',
  },
]

/**
 * Figma's reasons (11311:254584), as lib/applications/disqualify-reasons.ts
 * has them. Not in the API yet: the server has nine of its own.
 */
export const disqualificationReasons = [
  { code: 'not_qualified', label: 'Doesn’t meet required qualifications' },
  { code: 'lacks_experience', label: 'Not enough relevant experience' },
  { code: 'skills_mismatch', label: 'Skills don’t match the role' },
  { code: 'failed_assessment', label: 'Didn’t pass assessment' },
  { code: 'salary_expectations', label: 'Salary expectations don’t align' },
  { code: 'location_mismatch', label: 'Location or work arrangement doesn’t fit' },
  { code: 'not_eligible', label: 'Not eligible to work in this location' },
  { code: 'stronger_candidate', label: 'Stronger candidate selected' },
  { code: 'duplicate', label: 'Duplicate application' },
  { code: 'accepted_other_offer', label: 'Accepted another offer' },
  { code: 'not_interested', label: 'No longer interested' },
  { code: 'unresponsive', label: 'Unresponsive' },
  { code: 'timing', label: 'Timing doesn’t work' },
  { code: 'position_filled', label: 'Position filled' },
  { code: 'position_closed', label: 'Position closed or on hold' },
  { code: 'other', label: 'Other (requires a note)' },
]

export const applicantSettings = {
  send_status_emails: true,
  reapply_block_months: 0,
  reapply_block_available: true,
}

/** Demo candidates per job id (applications.mjs). */
export const applications = makeApplications(jobs, stages, tags)

/**
 * The company's email templates: the composer's four chips and its Templates
 * menu (Figma: Email and templates, 10670:730604). Bodies are Figma's, with
 * the API's `{{placeholders}}`.
 */
export const emailTemplates = [
  {
    id: 'et-interview-invite',
    name: 'Interview invite',
    subject: 'Interview Invitation',
    body: 'Hi {{first_name}},\n\nThanks for applying for the {{job_title}}.\nWe’d like to invite you to an interview with {{interviewer_name}}.\nIt’ll take about {{duration}}.\n\nPlease pick a time that works for you: {{booking_link}}\nIf none of the slots suit, just reply and we’ll find another time.\n\nBest,\n{{sender_name}}\n{{sender_title}}',
    updated_at: days(3),
    stages: ['interview'],
    visibility: 'everyone',
  },
  {
    id: 'et-next-steps',
    name: 'Next steps',
    subject: 'Next steps for the {{job_title}} role',
    body: 'Hi {{first_name}},\n\nThanks again for your time during the interview process. We’ve really enjoyed getting to know you, and we’d like to move forward with references for the {{job_title}} role at {{company_name}}.\n\nCould you share contact details for two professional referees? Ideally at least one should be a recent manager.\n\nIf you have any questions, just reply to this email.\n\nBest,\n{{sender_name}}\n{{sender_title}}',
    updated_at: days(9),
    stages: ['shortlisted', 'interview'],
    visibility: 'everyone',
  },
  {
    id: 'et-disqualification',
    name: 'Disqualification',
    subject: 'Update on your {{job_title}} application',
    body: 'Hi {{first_name}},\n\nThanks for applying for the {{job_title}}.\n\nAfter careful consideration, we’ve decided not to move forward with your application. This was a difficult decision, and it doesn’t reflect your potential.\nWe’d love to stay in touch. You can find future openings on our careers page: {{careers_page}}\n\nBest,\n{{sender_name}}\n{{sender_title}}',
    updated_at: days(14),
    stages: ['disqualified'],
    visibility: 'everyone',
  },
  {
    id: 'et-offer',
    name: 'Offer',
    subject: 'Your offer for the {{job_title}} role',
    body: 'Hi {{first_name}},\n\nWe’re delighted to offer you the {{job_title}} role at {{company_name}}. Your offer letter is attached.\n\nBest,\n{{sender_name}}\n{{sender_title}}',
    updated_at: days(21),
    stages: ['offer'],
    visibility: 'me',
  },
]

export const emailSettings = { reply_to: 'hiring@northwind.example.test' }

/**
 * Not in the API yet: the person's own Google or Microsoft mailbox and
 * calendar (Figma: Connect email and calendar, 11311:249555). Empty until they
 * connect one.
 */
export const mailbox = { provider: '', email: '', mail: false, calendar: false }

/** Not in the API yet: booking links and hours (Figma: Communications/Events, 12289:338106). */
export const bookingLinks = []
export const availability = null
