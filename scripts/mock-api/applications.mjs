/**
 * Demo candidates for the mock API: made-up people at example.test addresses,
 * generated from a fixed seed so every restart gives the same list. Each job
 * gets as many as its `applicant_count`, and its newest `new_applicant_count`
 * are still unopened (they show "New").
 */

const FIRST = [
  'Amara',
  'Ben',
  'Chloe',
  'Daniel',
  'Ebun',
  'Fatima',
  'George',
  'Hana',
  'Isaac',
  'Jade',
  'Kofi',
  'Laura',
  'Mateo',
  'Nadia',
  'Oliver',
  'Priya',
  'Quentin',
  'Rosa',
  'Samuel',
  'Tomasz',
  'Uma',
  'Victor',
  'Wanjiru',
  'Xavier',
  'Yusuf',
  'Zoë',
  'Aoife',
  'Bilal',
  'Carmen',
  'Dmitri',
  'Elif',
  'Felix',
  'Grace',
  'Hiroshi',
  'Ines',
  'José',
  'Kemi',
  'Leila',
  'Marcus',
  'Niamh',
  'Olu',
  'Pedro',
  'Ruth',
  'Sanjay',
  'Tariq',
  'Ana',
  'Wei',
  'Chinedu',
  'Freya',
  'Omar',
]
const LAST = [
  'Adeyemi',
  'Brown',
  'Chen',
  'Dubois',
  'Evans',
  'Fernández',
  'Gallagher',
  'Hassan',
  'Ibrahim',
  'Jones',
  'Kowalski',
  'Lindqvist',
  'Mensah',
  'Nakamura',
  'Okafor',
  'Patel',
  'Quinn',
  'Rossi',
  'Silva',
  'Taylor',
  'Usman',
  'Varga',
  'Walsh',
  'Xu',
  'Yilmaz',
  'Zhang',
  'Achebe',
  'Byrne',
  'Costa',
  'Diallo',
  'Ekström',
  'Fischer',
  'García',
  'Hughes',
  'Iyer',
  'Khan',
  'Murphy',
  'Novak',
  "O'Brien",
  'Petrov',
  'Reyes',
  'Singh',
  'Thompson',
  'Wright',
  'Kariuki',
  'Moreau',
]
/** ISO country codes, weighted towards the UK. */
const COUNTRIES = [
  'GB',
  'GB',
  'GB',
  'GB',
  'GB',
  'GB',
  'IE',
  'US',
  'CA',
  'NG',
  'KE',
  'GH',
  'IN',
  'PK',
  'DE',
  'FR',
  'ES',
  'PT',
  'NL',
  'PL',
  'BR',
  'AU',
  'ZA',
]
const SOURCES = [
  'careers_page',
  'careers_page',
  'linkedin',
  'linkedin',
  'referral',
  'indeed',
  'direct',
]
const COMPANIES = [
  'Northwind',
  'Contoso',
  'Fabrikam',
  'Globex',
  'Initech',
  'Umbrella Health',
  'Wayne Studio',
  'Acme Retail',
  'Blue Harbour',
  'Tandem Labs',
  'Freelance',
  'Self-employed',
]
const NOTICE = ['Immediately', '2 weeks', '1 month', '2 months', '3 months']
const LINK_KINDS = ['website', 'linkedin', 'github', 'x']

function linkUrl(type, local) {
  const handle = local.replace('.', '-')
  if (type === 'website') return `https://${handle}.example.test`
  return `https://${type}.example.test/${handle}`
}

/** Where opened applications sit, out of 100. Unopened ones are all in Applied. */
const STAGE_WEIGHTS = [
  ['applied', 42],
  ['shortlisted', 20],
  ['interview', 13],
  ['offer', 5],
  ['hired', 3],
  ['disqualified', 17],
]

// mulberry32: small, fast and the same everywhere.
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function hash(text) {
  let h = 2_166_136_261
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16_777_619)
  return h >>> 0
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)]

function weighted(rng, weights) {
  let roll = rng() * weights.reduce((sum, [, w]) => sum + w, 0)
  for (const [value, w] of weights) {
    roll -= w
    if (roll < 0) return value
  }
  return weights[0][0]
}

const ascii = (text) =>
  text
    .normalize('NFD')
    .replace(/[^\p{Letter}]/gu, '')
    .replace(/[^a-zA-Z]/g, '')
    .toLowerCase()

/** A current job title near the one applied for: "Senior Product Designer" → "Product Designer". */
function roleFor(title, years) {
  const base = title
    .replace(/^(Senior|Junior|Lead|Principal)\s+/i, '')
    .replace(/\s+Intern$/i, ' Assistant')
  if (years >= 9) return `Lead ${base}`
  if (years >= 5) return `Senior ${base}`
  return base
}

/** Status that goes with a stage, as the server would set it. */
function statusFor(stageKey, opened, flagged) {
  if (stageKey === 'hired') return 'hired'
  if (stageKey === 'disqualified') return 'rejected'
  if (flagged) return 'flagged'
  return opened ? 'in_review' : 'received'
}

function makeApplications(jobs, stages, tags) {
  const stageId = Object.fromEntries(stages.map((stage) => [stage.key, stage.id]))
  const byJob = {}
  for (const job of jobs) {
    const rng = seeded(hash(job.id))
    const total = job.applicant_count ?? 0
    const fresh = Math.min(total, job.new_applicant_count ?? 0)
    const since = Date.parse(job.published_at ?? job.created_at ?? new Date().toISOString())
    const span = Math.max(3_600_000, Date.now() - since)
    const used = new Set()
    // Newest first: the first `fresh` are the unopened ones.
    const times = Array.from({ length: total }, () => Date.now() - rng() * span).sort(
      (a, b) => b - a,
    )

    byJob[job.id] = times.map((time, i) => {
      const first = pick(rng, FIRST)
      const last = pick(rng, LAST)
      let local = `${ascii(first)}.${ascii(last)}`
      for (let n = 2; used.has(local); n++) local = `${ascii(first)}.${ascii(last)}${n}`
      used.add(local)

      const opened = i >= fresh
      const stageKey = opened ? weighted(rng, STAGE_WEIGHTS) : 'applied'
      const flagged = stageKey === 'applied' && rng() < 0.06
      const tagRoll = rng()
      const tagIds =
        tagRoll < 0.06
          ? [tags[0]?.id, tags[1]?.id].filter(Boolean)
          : tagRoll < 0.3
            ? [pick(rng, tags)?.id].filter(Boolean)
            : []
      const years = 1 + Math.floor(rng() * 14)
      const company = pick(rng, COMPANIES)
      const role = roleFor(job.title, years)
      // Made-up addresses on example.test, so no link reaches a real profile.
      const linkRoll = rng()
      const kinds =
        linkRoll < 0.1
          ? []
          : linkRoll < 0.7
            ? [pick(rng, LINK_KINDS)]
            : LINK_KINDS.filter(() => rng() < 0.6).slice(0, 3)
      const links = kinds.map((type) => ({ type, url: linkUrl(type, local) }))

      return {
        id: `${job.id}-app-${String(i + 1).padStart(3, '0')}`,
        name: `${first} ${last}`,
        email: `${local}@example.test`,
        country: pick(rng, COUNTRIES),
        source: pick(rng, SOURCES),
        status: statusFor(stageKey, opened, flagged),
        flag_count: flagged ? 1 : 0,
        has_files: rng() < 0.92,
        opened,
        submitted_at: new Date(time).toISOString(),
        stage_id: stageId[stageKey],
        followed: rng() < 0.1,
        note_count: rng() < 0.2 ? 1 + Math.floor(rng() * 3) : 0,
        tag_ids: tagIds,
        assignee_ids: [],
        experience: years === 1 ? '1 yr' : `${years} yrs`,
        company,
        links,
        // Detail only (GET one application).
        detail: {
          years,
          company,
          role,
          notice: pick(rng, NOTICE),
          // Ofcom keeps 07700 900000 to 900999 for fiction: never a real phone.
          phone: `+44 7700 900${String(Math.floor(rng() * 1000)).padStart(3, '0')}`,
          right_to_work: rng() < 0.85 ? 'Yes' : 'No, I will need sponsorship',
        },
      }
    })
  }
  if (process.env.MOCK_DATA === 'worst' && jobs[0]) worstCase(byJob[jobs[0].id])
  return byJob
}

/**
 * MOCK_DATA=worst (dev only): the first job's newest candidates get the
 * realistic worst case, one failure per row, to see what the table and the
 * candidate panel do with it (break-ui, 29 Dec). No length limits were found
 * on the client for names, emails, companies or roles.
 */
const WORST = [
  {
    name: 'Aleksandra Wiśniewska-Kowalczyk',
    email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.test',
    company: 'Northwind Industries Holdings International Group',
    role: 'Principal Product Designer, Design Systems & Accessibility',
  },
  { name: 'Jo', email: 'jo@x.example.test', company: '', role: '' },
  {
    name: 'Nguyễn Thị Ánh Tuyết',
    email: 'anh.tuyet@example.test',
    company: 'Công ty TNHH Thiết kế Sài Gòn',
    role: 'Senior Product Designer',
  },
  {
    name: 'Christopher Alexander Montgomery III',
    email: 'c.a.montgomery.iii@example.test',
    company: 'Acme',
    role: 'Product Designer',
  },
  { name: '😀 Sam', email: 'sam@example.test', company: 'Freelance', role: 'Designer' },
]

function worstCase(list = []) {
  WORST.forEach((worst, i) => {
    const app = list[i]
    if (!app) return
    app.name = worst.name
    app.email = worst.email
    app.company = worst.company
    app.detail = { ...app.detail, company: worst.company, role: worst.role }
  })
  // Every tag on the first, and a long one among them.
  if (list[0]) list[0].tag_ids = ['tag-strong', 'tag-referral', 'tag-visa']
}

export { hash, makeApplications, seeded }
