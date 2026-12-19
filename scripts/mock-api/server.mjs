#!/usr/bin/env node
/**
 * A fake Open HR API for building pages locally, without staging.
 *
 *   npm run dev:mock        # mock API on :4010 + the app on :3000, already signed in
 *
 * The app's dev proxy (next.config.ts) sends /api/v1 here when
 * DEV_API_PROXY_TARGET=http://localhost:4010. Everything lives in memory and
 * resets when the server restarts.
 *
 * Unknown GETs answer 404 NOT_MOCKED and are logged in yellow, so a new page
 * shows which endpoints it still needs: add a route below (or data in
 * data.mjs). Unknown writes answer 200 with an empty object so forms can be
 * clicked through.
 */
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'

import * as seed from './data.mjs'

const PORT = Number(process.env.MOCK_API_PORT ?? 4010)
/** Milliseconds added to every answer, to see loading states. MOCK_API_DELAY=600 */
const DELAY = Number(process.env.MOCK_API_DELAY ?? 150)

const db = structuredClone({
  me: seed.me,
  hiringMe: seed.hiringMe,
  people: seed.people,
  departments: seed.departments,
  jobs: seed.jobs,
  templates: seed.templates,
  catalog: seed.catalog,
  verification: seed.verification,
  companySetup: seed.companySetup,
  stages: seed.stages,
  tags: seed.tags,
  disqualificationReasons: seed.disqualificationReasons,
  applicantSettings: seed.applicantSettings,
  applications: seed.applications,
  members: {},
})

const ok = (data, meta = {}) => ({
  status: 200,
  body: { data, meta: { request_id: rid(), ...meta } },
})
const fail = (status, code, message) => ({
  status,
  body: { error: { code, message }, meta: { request_id: rid() } },
})
const rid = () => randomUUID().replaceAll('-', '').slice(0, 24)
const now = () => new Date().toISOString()

function jobCounts() {
  const by_status = {}
  for (const job of db.jobs) by_status[job.status] = (by_status[job.status] ?? 0) + 1
  return { all: db.jobs.length, by_status }
}

function listRow(job) {
  const { description_sections, pay, skills, ...row } = job
  return row
}

function filterJobs(q) {
  let rows = db.jobs
  const statuses = q.getAll('status').flatMap((s) => s.split(','))
  if (statuses.length) rows = rows.filter((j) => statuses.includes(j.status))
  const text = q.get('q')?.toLowerCase()
  if (text) rows = rows.filter((j) => j.title.toLowerCase().includes(text))
  const dept = q.get('department_id')
  if (dept) rows = rows.filter((j) => j.department_id === dept)
  return rows
}

/** [method, path pattern, handler]. `:name` matches one segment. */
const routes = [
  ['GET', '/auth/me', () => ok(db.me)],
  [
    'POST',
    '/auth/login',
    () => ok({ user: db.me, onboarding: db.me.onboarding, csrf_token: db.me.csrf_token }),
  ],
  ['POST', '/auth/logout', () => ok({})],

  ['GET', '/hiring/me', () => ok(db.hiringMe)],
  ['GET', '/hiring/people', () => ok(db.people)],
  ['GET', '/hiring/departments', () => ok(db.departments)],
  ['GET', '/hiring/catalog', () => ok(db.catalog)],
  [
    'GET',
    '/hiring/templates',
    (_p, q) => {
      const kind = q.get('kind')
      return ok(db.templates.filter((t) => !kind || t.kind === kind))
    },
  ],

  ['GET', '/hiring/tags', () => ok(db.tags)],
  ['GET', '/hiring/disqualification-reasons', () => ok(db.disqualificationReasons)],
  ['GET', '/hiring/applicant-settings', () => ok(db.applicantSettings)],

  ['GET', '/organization/verification', () => ok(db.verification)],
  ['GET', '/organization/agreements', () => ok(db.companySetup)],

  ['GET', '/jobs/counts', () => ok(jobCounts())],
  ['GET', '/jobs', (_p, q) => ok(filterJobs(q).map(listRow), { has_more: false })],
  [
    'POST',
    '/jobs',
    (_p, _q, body) => {
      const job = {
        ...seed.blankJob(),
        ...body,
        id: randomUUID(),
        job_code: `JOB-${String(db.jobs.length + 1).padStart(4, '0')}`,
        status: 'draft',
        revision: 1,
        created_by: db.me.id,
        created_at: now(),
        updated_at: now(),
      }
      db.jobs.unshift(job)
      return ok(job)
    },
  ],
  [
    'GET',
    '/jobs/:id',
    ({ id }) => {
      const job = db.jobs.find((j) => j.id === id)
      return job ? ok(job) : fail(404, 'NOT_FOUND', 'job not found')
    },
  ],
  ['PATCH', '/jobs/:id', ({ id }, _q, body) => updateJob(id, body)],
  ['PUT', '/jobs/:id/details', ({ id }, _q, body) => updateJob(id, body)],
  [
    'DELETE',
    '/jobs/:id',
    ({ id }) => {
      db.jobs = db.jobs.filter((j) => j.id !== id)
      return ok({})
    },
  ],
  [
    'POST',
    '/jobs/:id/:action',
    ({ id, action }) => {
      const next = {
        pause: 'paused',
        resume: 'published',
        close: 'closed',
        reopen: 'published',
        archive: 'archived',
        'to-draft': 'draft',
        withdraw: 'draft',
        publish: 'published',
      }[action]
      if (!next) return null
      const job = db.jobs.find((j) => j.id === id)
      if (!job) return fail(404, 'NOT_FOUND', 'job not found')
      job.status = next
      job.revision += 1
      job.updated_at = now()
      if (next === 'published') job.published_at ??= now()
      return ok(action === 'publish' ? { job, warnings: [] } : job)
    },
  ],
  // Each job's team, kept per job so a change sticks.
  ['GET', '/jobs/:id/members', ({ id }) => ok(membersOf(id))],
  [
    'PUT',
    '/jobs/:id/members',
    ({ id }, _q, body) => {
      const job = db.jobs.find((j) => j.id === id)
      if (!job) return fail(404, 'NOT_FOUND', 'Job not found')
      const rows = Array.isArray(body.members) ? body.members : []
      if (rows.some((row) => row.user_id === job.created_by)) {
        return fail(422, 'VALIDATION_FAILED', 'The creator already has access')
      }
      db.members[id] = rows.map((row) => {
        const person = db.people.find((p) => p.user_id === row.user_id)
        return { user_id: row.user_id, name: person?.name, email: person?.email, role: row.role }
      })
      // The list's Managed by is the creator, when they were on it, and the
      // hiring managers: those already shown keep their place, new ones go last.
      const managing = new Set(
        db.members[id].filter((m) => m.role === 'hiring_manager').map((m) => m.user_id),
      )
      const kept = (job.managers ?? []).filter(
        (m) => m.user_id === job.created_by || managing.has(m.user_id),
      )
      job.managers = [
        ...kept,
        ...db.members[id]
          .filter((m) => managing.has(m.user_id) && !kept.some((k) => k.user_id === m.user_id))
          .map((m) => ({ user_id: m.user_id, name: m.name })),
      ]
      job.revision += 1
      job.updated_at = now()
      return ok(db.members[id])
    },
  ],
  ['GET', '/jobs/:id/publish-check', () => ok({ blocking: [], warnings: [], gates: [] })],
  ['GET', '/jobs/:id/stages', ({ id }) => ok(stagesOf(id))],
  ['GET', '/jobs/:id/applications', ({ id }, q) => ok(applicationPage(id, q))],
  [
    'POST',
    '/jobs/:id/applications/bulk/stage',
    ({ id }, _q, body) => {
      const ids = body.application_ids ?? []
      return ok(
        ids.map((appId) => ({
          application_id: appId,
          ok: Boolean(moveStage(id, appId, body.stage_id)),
          reason: '',
        })),
      )
    },
  ],
  [
    'GET',
    '/jobs/:id/applications/:appId',
    ({ id, appId }) => {
      const app = appOf(id, appId)
      if (!app) return fail(404, 'NOT_FOUND', 'application not found')
      if (!app.opened) {
        app.opened = true
        if (app.status === 'received') app.status = 'in_review'
        const job = db.jobs.find((j) => j.id === id)
        if (job?.new_applicant_count) job.new_applicant_count -= 1
      }
      return ok(applicationDetail(id, app))
    },
  ],
  [
    'POST',
    '/jobs/:id/applications/:appId/stage',
    ({ id, appId }, _q, body) => {
      const app = moveStage(id, appId, body.stage_id)
      if (!app) return fail(404, 'NOT_FOUND', 'application not found')
      return ok({ status: app.status, decided_at: app.decided_at, stage_id: app.stage_id })
    },
  ],
  [
    'PUT',
    '/jobs/:id/applications/:appId/tags',
    ({ id, appId }, _q, body) => {
      const app = appOf(id, appId)
      if (!app) return fail(404, 'NOT_FOUND', 'application not found')
      app.tag_ids = (body.tag_ids ?? []).filter((tagId) => db.tags.some((t) => t.id === tagId))
      return ok(db.tags.filter((t) => app.tag_ids.includes(t.id)))
    },
  ],
  ['PUT', '/jobs/:id/applications/:appId/follow', ({ id, appId }) => setFollow(id, appId, true)],
  [
    'DELETE',
    '/jobs/:id/applications/:appId/follow',
    ({ id, appId }) => setFollow(id, appId, false),
  ],
  ['GET', '/jobs/:id/applications/:appId/activity', () => ok({ items: [] })],
  ['GET', '/jobs/:id/applications/:appId/notes', () => ok([])],
  ['GET', '/jobs/:id/applications/:appId/emails', () => ok([])],
  ['GET', '/jobs/:id/applications/:appId/interviews', () => ok([])],
  ['GET', '/jobs/:id/applications/:appId/offers', () => ok([])],
]

// Demo candidates (applications.mjs). `detail` holds what only the single
// application read returns.
const appsOf = (jobId) => db.applications[jobId] ?? []
const appOf = (jobId, appId) => appsOf(jobId).find((a) => a.id === appId)
function summary(app) {
  const row = { ...app }
  delete row.detail
  delete row.decided_at
  return row
}

function stagesOf(jobId) {
  const apps = appsOf(jobId)
  return db.stages.map((s) => ({ ...s, count: apps.filter((a) => a.stage_id === s.id).length }))
}

function applicationPage(jobId, q) {
  const all = appsOf(jobId)
  let rows = all
  const statuses = q
    .getAll('status')
    .flatMap((s) => s.split(','))
    .filter(Boolean)
  if (statuses.length) rows = rows.filter((a) => statuses.includes(a.status))
  const text = q.get('q')?.trim().toLowerCase()
  if (text) rows = rows.filter((a) => a.name.toLowerCase().includes(text) || a.email.includes(text))
  if (q.get('new') === 'true') rows = rows.filter((a) => !a.opened)
  if (q.get('stage')) rows = rows.filter((a) => a.stage_id === q.get('stage'))
  if (q.get('tag')) rows = rows.filter((a) => a.tag_ids.includes(q.get('tag')))
  if (q.get('followed') === 'true') rows = rows.filter((a) => a.followed)
  if (q.get('source')) rows = rows.filter((a) => a.source === q.get('source'))
  const limit = Number(q.get('limit')) || 50
  const start = Number(q.get('cursor')) || 0
  const page = rows.slice(start, start + limit)
  const counts = {}
  for (const a of all) counts[a.status] = (counts[a.status] ?? 0) + 1
  const stage_counts = {}
  for (const a of all) stage_counts[a.stage_id] = (stage_counts[a.stage_id] ?? 0) + 1
  return {
    items: page.map(summary),
    counts,
    stage_counts,
    next_cursor: start + limit < rows.length ? String(start + limit) : '',
  }
}

function applicationDetail(jobId, app) {
  const { detail } = app
  const fileId = `${app.id}-cv`
  return {
    ...summary(app),
    job_id: jobId,
    can_decide: true,
    decided_at: app.decided_at,
    tags: db.tags.filter((t) => app.tag_ids.includes(t.id)),
    answers: [
      {
        question_id: 'q-phone',
        label: 'Phone number',
        section: 'Contact',
        type: 'phone',
        value: detail.phone,
      },
      {
        question_id: 'q-company',
        label: 'Current company',
        section: 'Experience',
        type: 'short_text',
        value: detail.company,
      },
      {
        question_id: 'q-years',
        label: 'Years of experience',
        section: 'Experience',
        type: 'number',
        value: detail.years,
      },
      {
        question_id: 'q-notice',
        label: 'Notice period',
        section: 'Experience',
        type: 'short_text',
        value: detail.notice,
      },
      {
        question_id: 'q-rtw',
        label: 'Do you have the right to work in the UK?',
        section: 'Eligibility',
        type: 'single_choice',
        value: detail.right_to_work,
      },
      ...(app.has_files
        ? [
            {
              question_id: 'q-cv',
              label: 'CV',
              section: 'Documents',
              type: 'file',
              file_id: fileId,
            },
          ]
        : []),
    ],
    files: app.has_files
      ? [
          {
            id: fileId,
            question_id: 'q-cv',
            filename: `CV - ${app.name}.pdf`,
            content_type: 'application/pdf',
            size_bytes: 180_000 + ((app.id.length * 7919) % 300_000),
          },
        ]
      : [],
  }
}

function moveStage(jobId, appId, stageId) {
  const app = appOf(jobId, appId)
  const target = db.stages.find((s) => s.id === stageId)
  if (!app || !target) return null
  app.stage_id = target.id
  app.status =
    target.key === 'hired' ? 'hired' : target.key === 'disqualified' ? 'rejected' : 'in_review'
  app.decided_at = target.final ? now() : undefined
  app.opened = true
  return app
}

function setFollow(jobId, appId, followed) {
  const app = appOf(jobId, appId)
  if (!app) return fail(404, 'NOT_FOUND', 'application not found')
  app.followed = followed
  return ok({})
}

function membersOf(id) {
  if (!db.members[id]) {
    // A job's team starts as the managers the list shows, less its creator.
    const job = db.jobs.find((j) => j.id === id)
    db.members[id] = (job?.managers ?? [])
      .filter((m) => m.user_id !== job.created_by)
      .map((m) => {
        const person = db.people.find((p) => p.user_id === m.user_id)
        return { ...person, role: 'hiring_manager' }
      })
  }
  return db.members[id]
}

function updateJob(id, body) {
  const job = db.jobs.find((j) => j.id === id)
  if (!job) return fail(404, 'NOT_FOUND', 'job not found')
  Object.assign(job, body, { revision: job.revision + 1, updated_at: now() })
  const dept = db.departments.find((d) => d.id === job.department_id)
  if (dept) job.department_name = dept.name
  return ok(job)
}

function match(method, path) {
  const parts = path.split('/').filter(Boolean)
  for (const [m, pattern, handler] of routes) {
    if (m !== method) continue
    const want = pattern.split('/').filter(Boolean)
    if (want.length !== parts.length) continue
    const params = {}
    if (
      want.every((w, i) =>
        w.startsWith(':')
          ? ((params[w.slice(1)] = decodeURIComponent(parts[i])), true)
          : w === parts[i],
      )
    ) {
      return { handler, params }
    }
  }
  return null
}

const colour = (code, text) => (process.stdout.isTTY ? `\x1b[${code}m${text}\x1b[0m` : text)

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://mock')
  const path = url.pathname.replace(/^\/api\/v1/, '') || '/'
  let body
  if (!['GET', 'HEAD'].includes(req.method)) {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    try {
      body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : undefined
    } catch {
      body = undefined
    }
  }

  const found = match(req.method, path)
  let result = found ? found.handler(found.params, url.searchParams, body ?? {}) : null
  if (!result) {
    result = req.method === 'GET' ? fail(404, 'NOT_MOCKED', `no mock for GET ${path}`) : ok({})
    console.log(colour(33, `${req.method} ${path}${url.search} → ${result.status} (not mocked)`))
  } else {
    console.log(`${req.method} ${path}${url.search} → ${result.status}`)
  }

  if (DELAY) await new Promise((r) => setTimeout(r, DELAY))
  res.writeHead(result.status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(result.body))
}).listen(PORT, () => {
  console.log(`Mock Open HR API on http://localhost:${PORT}/api/v1 (signed in as ${db.me.email})`)
})
