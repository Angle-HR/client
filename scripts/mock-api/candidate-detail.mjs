/**
 * What the candidate panel shows beyond the list row: screening answers, a
 * one-page CV as a real PDF, notes, emails, interviews and the timeline. All
 * made up, from a seed per application, so a restart gives the same people.
 * Addresses stay on example.test and phones in Ofcom's fiction range.
 */

const DAY = 86_400_000

const SCREENING = [
  {
    id: 'q-why',
    label: 'Why do you want to join us?',
    answers: [
      'I have followed your product for a while and like how plainly it explains HR to small teams. I want to help more companies get the basics right without a big HR department.',
      'The role sits where I do my best work: close to customers, with room to ship small improvements every week. Your values page also reads like it was written by real people.',
      'I am looking for a team that cares about craft and moves quickly. The way you describe the role, owning a problem from research to release, is exactly what I want next.',
      'A friend who works with you recommended the team. I like that you hire across the UK and Europe, and I want to work somewhere that takes remote work seriously.',
    ],
  },
  {
    id: 'q-proud',
    label: 'Tell us about a piece of work you are proud of.',
    answers: [
      'I led the redesign of our onboarding flow. We cut the steps from nine to four and the share of people who finished it went from 54% to 81% in a month.',
      'I rebuilt our reporting so managers could see their team at a glance. It replaced three spreadsheets and saved each manager about two hours a week.',
      'Last year I ran a small research project with twelve customers. What we learned changed our roadmap, and the feature that came out of it is now our most used.',
      'I set up our first design system. It started with buttons and inputs and now covers forty components that four product teams use every day.',
    ],
  },
  {
    id: 'q-salary',
    label: 'What are your salary expectations?',
    answers: ['£42,000 to £48,000', '£50,000 to £58,000', '£60,000 to £70,000', 'Open to discuss'],
  },
]

const NOTES = [
  'Strong portfolio. The case studies show clear thinking about trade-offs.',
  'Spoke on the phone: friendly, clear, and asked good questions about the team.',
  'Notice period is longer than we hoped, but worth waiting for.',
  'Would be a good fit for the platform team as well. Worth a second look.',
  'Salary expectations are within the band.',
  'Asked about hybrid working: happy with two days in the office.',
]

const EMAILS = [
  {
    subject: 'Thanks for applying',
    body: 'Hi {name},\n\nThanks for applying. We have read your application and would like to learn more. We will be in touch about next steps this week.\n\nBest wishes,\n{sender}',
  },
  {
    subject: 'Next steps for your application',
    body: 'Hi {name},\n\nWe enjoyed reading your application and would like to invite you to a short call with the team. Could you let us know a few times that work for you?\n\nBest wishes,\n{sender}',
  },
]

const SKILLS = [
  'Research',
  'User research',
  'Prototyping',
  'Usability testing',
  'Wireframing',
  'Stakeholder management',
  'Figma',
  'Writing',
  'Data analysis',
  'Workshops',
  'Accessibility',
  'Design systems',
  'SQL',
  'Planning',
  'Presenting',
  'Mentoring',
]

const EARLIER_ROLES = [
  'Junior designer',
  'Research assistant',
  'Product associate',
  'Graduate analyst',
  'Operations assistant',
]
const EARLIER_COMPANIES = ['Example Company', 'Contoso Labs', 'Tailspin Studio', 'Litware']
const GRADES = ['First-class honours', 'Upper second-class (2:1)', 'Grade: 4.5/5', 'Distinction']
const LANGUAGES = ['French', 'Spanish', 'German', 'Polish', 'Portuguese', 'Hindi', 'Yoruba']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const CURRENT_BULLETS = [
  'Leads projects from first research to release, with a small cross-functional team.',
  'Improved a key onboarding flow; completion rose from 54% to 81%.',
  'Mentors two junior colleagues and runs the monthly team critique.',
]
const EARLIER_BULLETS = [
  'Worked across three product teams on everyday tools for small businesses.',
  'Ran interviews and usability tests with customers every month.',
]

const SCHOOLS = [
  'BA (Hons), Northfield University',
  'BSc, Harbour City University',
  'MA, Kingsmere College',
  'BA, University of Westbrook',
]

const pick = (rng, list) => list[Math.floor(rng() * list.length)]

/** Rolls an application's panel data. `role` and the people come from the caller. */
function makeCandidateDetail({ app, rng, people, meId, stageName, stageKey }) {
  const others = people.filter((p) => p.user_id !== meId)
  const someone = () => pick(rng, people)
  const submitted = Date.parse(app.submitted_at)
  // A time `min` to `max` days after they applied; for recent applicants, a
  // point between applying and now, so nothing lands in the future.
  const span = Math.max(60_000, Date.now() - 60_000 - submitted)
  const later = (min, max) => {
    const offset = (min + rng() * (max - min)) * DAY
    return submitted + (offset < span ? offset : span * (0.2 + 0.75 * rng()))
  }
  const firstNote = Math.floor(rng() * NOTES.length)

  const notes = Array.from({ length: app.note_count }, (_, i) => {
    const author = i === 0 && rng() < 0.5 ? people.find((p) => p.user_id === meId) : someone()
    const at = new Date(later(0.2, 6)).toISOString()
    return {
      id: `${app.id}-note-${i + 1}`,
      author_id: author.user_id,
      body: NOTES[(firstNote + i) % NOTES.length],
      mine: author.user_id === meId,
      created_at: at,
      updated_at: at,
      visibility: 'everyone',
      mentions: [],
      attachments: [],
      unread: false,
    }
  }).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  // The newest is new to you, when someone else wrote it.
  if (notes[0] && !notes[0].mine) notes[0].unread = true

  const past = !['applied'].includes(stageKey)
  const sender = pick(rng, people)
  const emails = past
    ? EMAILS.slice(0, stageKey === 'shortlisted' ? 1 : 2).map((mail, i) => {
        const at = new Date(later(0.5 + i * 2, 2 + i * 3)).toISOString()
        return {
          id: `${app.id}-mail-${i + 1}`,
          subject: mail.subject,
          body: mail.body
            .replace('{name}', app.name.split(' ')[0])
            .replace('{sender}', sender.name.split(' ')[0]),
          status: 'sent',
          error: '',
          sender_id: sender.user_id,
          template_id: '',
          scheduled_at: '',
          sent_at: at,
          created_at: at,
          attachments: [],
        }
      })
    : []

  const interviews = []
  if (stageKey === 'interview' || stageKey === 'offer' || stageKey === 'hired') {
    const upcoming = stageKey === 'interview'
    // A weekday, on the hour or half past, between 9:00 and 16:30 London time.
    const day = new Date(upcoming ? Date.now() + (1 + Math.floor(rng() * 9)) * DAY : later(3, 10))
    day.setUTCHours(9 + Math.floor(rng() * 7), rng() < 0.5 ? 0 : 30, 0, 0)
    // Saturday and Sunday move to the Monday after.
    if (day.getUTCDay() === 6) day.setUTCDate(day.getUTCDate() + 2)
    if (day.getUTCDay() === 0) day.setUTCDate(day.getUTCDate() + 1)
    const minutes = pick(rng, [30, 30, 45, 60])
    const kind = pick(rng, ['phone', 'phone', 'video', 'onsite'])
    interviews.push({
      id: `${app.id}-interview-1`,
      job_id: app.job_id,
      application_id: app.id,
      candidate_name: app.name,
      kind,
      location:
        kind === 'video'
          ? 'https://meet.example.test/openhr-call'
          : kind === 'onsite'
            ? '1 Example Street, London'
            : '',
      notes: '',
      starts_at: day.toISOString(),
      ends_at: new Date(day.getTime() + minutes * 60_000).toISOString(),
      duration_minutes: minutes,
      timezone: 'Europe/London',
      interviewer_ids: others.slice(0, 1 + Math.floor(rng() * 2)).map((p) => p.user_id),
      status: upcoming ? 'scheduled' : 'completed',
      created_by: sender.user_id,
    })
    // Not in the API yet: titles, types and everyone's replies (lib/applications/events.ts).
    for (const event of interviews) {
      const asked = event.interviewer_ids.filter((id) => id !== event.created_by)
      event.type = event.kind === 'phone' ? 'phone' : 'interview'
      event.provider = 'google_meet'
      event.title = `${event.kind === 'phone' ? 'Recruiter call' : 'Interview'} with ${app.name}`
      const person = (id, role, reply) => {
        const found = people.find((p) => p.user_id === id)
        return { user_id: id, name: found.name, email: found.email, role, reply }
      }
      event.attendees = [
        person(event.created_by, 'organizer', 'accepted'),
        {
          name: app.name,
          email: app.email,
          role: 'candidate',
          reply: upcoming && rng() < 0.4 ? 'awaiting' : 'accepted',
        },
        ...asked.map((id) => person(id, 'member', 'accepted')),
      ]
    }
  }

  // The timeline, newest first, as the server sends it: ids and short labels, no texts.
  const byWhom = (person) => ({ actor_id: person.user_id, actor_name: person.name })
  const events = [
    {
      type: 'applied',
      actor_id: '',
      actor_name: app.name,
      created_at: app.submitted_at,
      data: {},
    },
  ]
  if (past) {
    const at = new Date(later(0.3, 2)).toISOString()
    // A decision is written with the stage it moves to, and says why.
    if (stageKey === 'disqualified' || stageKey === 'hired') {
      events.push({
        type: 'status_changed',
        ...byWhom(sender),
        created_at: at,
        data: {
          from: 'in_review',
          to: stageKey === 'hired' ? 'hired' : 'rejected',
          reason: stageKey === 'hired' ? '' : 'not_qualified',
        },
      })
    }
    events.push({
      type: 'stage_changed',
      ...byWhom(sender),
      created_at: at,
      data: { from_stage: 'Applied', to_stage: stageName, to_kind: stageKey },
    })
  }
  for (const note of notes) {
    const author = people.find((p) => p.user_id === note.author_id)
    events.push({
      type: 'note_added',
      actor_id: author.user_id,
      actor_name: author.name,
      created_at: note.created_at,
      data: { note_id: note.id },
    })
  }
  for (const mail of emails) {
    // Written by someone, then sent by the server, whose line names nobody.
    events.push({
      type: 'message_queued',
      ...byWhom(sender),
      created_at: new Date(Date.parse(mail.sent_at) - 5000).toISOString(),
      data: { message_id: mail.id, scheduled: false },
    })
    events.push({
      type: 'message_sent',
      actor_id: '',
      actor_name: '',
      created_at: mail.sent_at,
      data: { message_id: mail.id },
    })
  }
  for (const interview of interviews) {
    events.push({
      type: interview.status === 'completed' ? 'interview_completed' : 'interview_scheduled',
      actor_id: sender.user_id,
      actor_name: sender.name,
      created_at: new Date(later(1, 4)).toISOString(),
      data: { interview_id: interview.id, starts_at: interview.starts_at, kind: interview.kind },
    })
  }
  const activity = events
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .map((event, i) => ({ id: i + 1, ...event }))

  const screening = SCREENING.map((question) => ({
    question_id: question.id,
    label: question.label,
    section: 'screening',
    type: question.id === 'q-salary' ? 'short_text' : 'long_text',
    value: pick(rng, question.answers),
  }))

  const skills = SKILLS.filter(() => rng() < 0.5).slice(0, 11)
  const school = pick(rng, SCHOOLS)
  const startMonth = Math.floor(rng() * 12)
  const earlier = { title: pick(rng, EARLIER_ROLES), company: pick(rng, EARLIER_COMPANIES) }
  const grade = pick(rng, GRADES)
  const languages = ['English', ...(rng() < 0.5 ? [pick(rng, LANGUAGES)] : [])]

  // Rolled last, so everything above stays as it was before offers were added.
  const offers = []
  if (stageKey === 'offer' || stageKey === 'hired') {
    const status = stageKey === 'hired' ? 'signed' : pick(rng, ['draft', 'sent', 'viewed'])
    const made = new Date(later(1, 3)).toISOString()
    offers.push({
      id: `${app.id}-offer-1`,
      title: 'Offer of employment',
      body: `Hi ${app.name.split(' ')[0]},\n\nWe’re delighted to offer you the role.`,
      compensation: '£55,000 a year',
      start_date: new Date(Date.now() + 40 * DAY).toISOString().slice(0, 10),
      expires_at: new Date(Date.now() + 7 * DAY).toISOString(),
      status,
      sent_at: status === 'draft' ? '' : made,
      viewed_at: status === 'viewed' || status === 'signed' ? made : '',
      signed_at: status === 'signed' ? made : '',
      signed_name: status === 'signed' ? app.name : '',
      declined_at: '',
      decline_reason: '',
      has_document: false,
      created_at: made,
    })
  }
  return {
    screening,
    notes,
    emails,
    interviews,
    offers,
    activity,
    cv: {
      school,
      skills: skills.length ? skills : ['Research', 'Writing', 'Planning'],
      started: 2026 - 1 - Math.floor(rng() * 4),
      startMonth,
      earlier,
      grade,
      languages,
    },
  }
}

// ---- A one-page CV as a PDF (Helvetica, A4), so the panel draws a real file.

/** PDF strings take Latin-1 here: accents are dropped, and ( ) \ escaped. */
function pdfText(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, (ch) => (ch === '£' ? '\\243' : ch === '·' ? '\\267' : '-'))
    .replace(/([()\\])/g, (m) => (m === '\\' ? m : `\\${m}`))
}

function makeResumePdf({ name, email, phone, place, role, company, years, cv }) {
  const lines = []
  let y = 780
  const text = (str, { size = 10, bold = false, grey = false, x = 56 } = {}) => {
    lines.push(
      `BT ${grey ? '0.42 g' : '0.08 g'} /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfText(str)}) Tj ET`,
    )
  }
  const rule = () => lines.push(`0.86 G 0.6 w 56 ${y} m 539 ${y} l S`)

  text(name, { size: 22, bold: true })
  y -= 22
  text(`${role} at ${company}`, { size: 12, grey: true })
  y -= 16
  text(`${email}   ·   ${phone}   ·   ${place}`, { size: 9, grey: true })
  y -= 22
  rule()
  y -= 28

  text('Profile', { size: 11, bold: true })
  y -= 16
  text(
    `${role} with ${years} ${years === 1 ? 'year' : 'years'} of experience, most recently at ${company}.`,
  )
  y -= 14
  text('Enjoys working closely with customers and shipping small improvements often.')
  y -= 28

  text('Experience', { size: 11, bold: true })
  y -= 18
  const month = MONTHS[cv.startMonth]
  text(`${role}, ${company}`, { bold: true })
  text(`${month} ${cv.started} to now`, { grey: true, x: 440 })
  y -= 15
  for (const bullet of CURRENT_BULLETS) {
    text(`-  ${bullet}`)
    y -= 14
  }
  y -= 10
  text(`${cv.earlier.title}, ${cv.earlier.company}`, { bold: true })
  text(`${month} ${cv.started - 3} to ${month} ${cv.started}`, { grey: true, x: 440 })
  y -= 15
  for (const bullet of EARLIER_BULLETS) {
    text(`-  ${bullet}`)
    y -= 14
  }
  y -= 18

  text('Education', { size: 11, bold: true })
  y -= 16
  text(cv.school)
  text(`${cv.started - 7} to ${cv.started - 4}`, { grey: true, x: 440 })
  y -= 14
  text(cv.grade, { grey: true })
  y -= 28

  text('Skills', { size: 11, bold: true })
  y -= 16
  text(cv.skills.join(', '))
  y -= 28

  text('Languages', { size: 11, bold: true })
  y -= 16
  text(cv.languages.join(', '))
  y -= 40
  rule()
  y -= 16
  text('Made-up demo data from the local mock API. Not a real person.', { size: 8, grey: true })

  const stream = lines.join('\n')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'))
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = Buffer.byteLength(out, 'latin1')
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) out += `${String(offset).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/**
 * Not in the API yet: the same CV as makeResumePdf, as a parser would read it,
 * for the panel's Parsed view (Figma 10670:730212).
 */
function makeParsedResume({ role, company, years, cv }) {
  const month = String(cv.startMonth + 1).padStart(2, '0')
  const [degree, ...schoolParts] = cv.school.split(', ')
  const school = schoolParts.join(', ')
  return {
    summary: `${role} with ${years} ${years === 1 ? 'year' : 'years'} of experience, most recently at ${company}. Enjoys working closely with customers and shipping small improvements often.`,
    experience: [
      {
        title: role,
        company,
        company_url: company ? `https://${slug(company)}.example.test` : '',
        start: `${cv.started}-${month}`,
        end: '',
        highlights: CURRENT_BULLETS,
      },
      {
        title: cv.earlier.title,
        company: cv.earlier.company,
        company_url: `https://${slug(cv.earlier.company)}.example.test`,
        start: `${cv.started - 3}-${month}`,
        end: `${cv.started}-${month}`,
        highlights: EARLIER_BULLETS,
      },
    ],
    education: [
      {
        degree,
        school,
        school_url: school ? `https://${slug(school)}.example.test` : '',
        start_year: cv.started - 7,
        end_year: cv.started - 4,
        details: [cv.grade],
      },
    ],
    skills: cv.skills,
    languages: cv.languages,
  }
}

export { makeCandidateDetail, makeParsedResume, makeResumePdf }
