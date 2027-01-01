/**
 * GET /hiring/candidates: everyone who has applied to any job, one row each,
 * by the server's rules (internal/hiring/appstore/candidate_list.go). The same
 * email address is the same person. The mock's person may decide on every job.
 */
const GROUP = { hired: 'hired', rejected: 'disqualified', withdrawn: 'disqualified' }
const RANK = { active: 0, hired: 1, disqualified: 2 }
const newest = (a, b) => b.app.submitted_at.localeCompare(a.app.submitted_at)

/** Every application, with its job, person and stage. */
function everyone({ jobs, stages, applications }) {
  return jobs.flatMap((job) =>
    (applications[job.id] ?? []).map((app) => {
      const stage = stages.find((item) => item.id === app.stage_id)
      const withdrawn = app.status === 'withdrawn'
      return {
        app,
        job,
        person: app.email.toLowerCase(),
        group: GROUP[app.status] ?? 'active',
        stage: withdrawn ? 'Withdrawn' : (stage?.name ?? 'Applied'),
        kind: withdrawn ? 'withdrawn' : (stage?.key ?? stage?.kind ?? 'applied'),
      }
    }),
  )
}

/** GET /jobs/:id/applications/:appId/others: the same person's other ones, open first, then newest. */
function otherApplications(db, app) {
  return everyone(db)
    .filter((entry) => entry.person === app.email.toLowerCase() && entry.app.id !== app.id)
    .sort((a, b) => RANK[a.group] - RANK[b.group] || newest(a, b))
    .map(({ app: other, job, stage, kind }) => ({
      application_id: other.id,
      job_id: job.id,
      job_code: job.code ?? '',
      job_title: job.title,
      stage,
      stage_kind: kind,
      submitted_at: other.submitted_at,
    }))
}

function candidatePage(db, q) {
  const { jobs, stages, applications } = db
  const all = everyone(db)
  const people = new Map()
  for (const entry of all) people.set(entry.person, [...(people.get(entry.person) ?? []), entry])
  const tabOf = (entries) => entries.map(({ group }) => group).sort((a, b) => RANK[a] - RANK[b])[0]

  const tab = q.get('tab') || 'active'
  const text = (q.get('q') ?? '').trim().toLowerCase()
  const wantedStages = q.getAll('stage').map((name) => name.toLowerCase())
  const has = (key, value) => q.getAll(key).length === 0 || q.getAll(key).includes(value)
  const opened = q.get('opened')
  const from = q.get('applied_from') ? Date.parse(q.get('applied_from')) : 0
  // Every filter has to match the same application.
  const matches = ({ app, job, stage }) =>
    has('job', job.id) &&
    has('source', app.source) &&
    (wantedStages.length === 0 || wantedStages.includes(stage.toLowerCase())) &&
    Date.parse(app.submitted_at) >= from &&
    (!opened || (opened === 'true') === (app.opened ?? false)) &&
    (q.get('followed') !== 'true' || app.followed) &&
    (!q.has('tag') || q.getAll('tag').some((id) => (app.tag_ids ?? []).includes(id))) &&
    has('application', app.id) &&
    (app.name.toLowerCase().includes(text) || app.email.toLowerCase().includes(text))

  const counts = { active: 0, interview: 0, hired: 0, disqualified: 0, all: people.size }
  const rows = []
  let anywhere = false
  for (const entries of people.values()) {
    const place = tabOf(entries)
    counts[place] += 1
    if (entries.some(({ kind }) => kind === 'interview')) counts.interview += 1
    const matching = entries.filter(matches)
    if (matching.length > 0) anywhere = true
    if (tab !== 'all' && tab !== 'interview' && tab !== place) continue
    const [shown] = matching
      .filter(({ group, kind }) =>
        tab === 'interview' ? kind === tab : ['all', 'disqualified', group].includes(tab),
      )
      .sort((a, b) => (tab === 'all' ? RANK[a.group] - RANK[b.group] : 0) || newest(a, b))
    if (!shown) continue
    const others = entries.filter((entry) => entry !== shown).sort(newest)
    rows.push({ ...shown, others: others.map((entry) => entry.job) })
  }
  const sort = q.get('sort') || 'newest'
  rows.sort((a, b) =>
    sort === 'name'
      ? a.app.name.localeCompare(b.app.name)
      : sort === 'oldest'
        ? newest(b, a)
        : newest(a, b),
  )

  const start = Number(q.get('cursor')) || 0
  const limit = Number(q.get('limit')) || 25
  const next = start + limit < rows.length ? String(start + limit) : undefined
  const used = new Map(all.map(({ stage, kind }) => [stage, kind]))
  const order = [...stages.map(({ name }) => name), 'Withdrawn']
  return {
    items: rows.slice(start, start + limit).map(({ app, job, stage, kind, others }) => ({
      name: app.name,
      email: app.email,
      country: app.country,
      application_id: app.id,
      job_id: job.id,
      job_code: job.code ?? '',
      job_title: job.title,
      stage,
      stage_kind: kind,
      submitted_at: app.submitted_at,
      other_applications: others.length,
      other_jobs: [...new Set(others)].map(({ title }) => title),
      opened: app.opened ?? false,
      followed: app.followed ?? false,
      can_decide: true,
    })),
    next_cursor: next,
    ...(start === 0
      ? {
          counts,
          options: {
            jobs: jobs
              .filter((job) => (applications[job.id] ?? []).length > 0)
              .map(({ id, code, title }) => ({ id, code: code ?? '', title }))
              .sort((a, b) => a.title.localeCompare(b.title)),
            stages: [...used]
              .map(([name, kind]) => ({ name, kind }))
              .sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name)),
            sources: [...new Set(all.map(({ app }) => app.source))].sort(),
          },
        }
      : {}),
    matches_in_other_tabs: rows.length === 0 && anywhere,
  }
}

export { candidatePage, otherApplications }
