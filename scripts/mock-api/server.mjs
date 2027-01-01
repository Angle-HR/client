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
 *
 * Changes to a job need its current revision in If-Match, as on the real API
 * (revisions.mjs): an old one answers 409.
 */
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'

import { hash, seeded } from './applications.mjs'
import { makeCandidateDetail, makeParsedResume, makeResumePdf } from './candidate-detail.mjs'
import { candidatePage, otherApplications } from './candidates.mjs'
import { contractRoutes, contractTemplates, seedContract } from './contracts.mjs'
import * as seed from './data.mjs'
import { refuseJobWrite } from './revisions.mjs'
import {
  findPlaces,
  placeDetails,
  submitVerification,
  VERIFICATION_STATES,
  verificationFor,
} from './verification.mjs'

/** The answers the real server checks the form of (Angle-HR/server, pkg/formschema). */
const ANSWER_FORMS = {
  link: /^https:\/\/[^\s/]+/,
  date: /^\d{4}-\d{2}-\d{2}$/,
  phone_number: /^\+[1-9]\d{6,14}$/,
}
let uploadCount = 0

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
  /** Application forms saved with PUT, by job id. A job without one has the default. */
  forms: {},
  catalog: seed.catalog,
  /** See verification.mjs for the states and how to pick one. */
  verification: VERIFICATION_STATES.includes(process.env.MOCK_VERIFICATION)
    ? verificationFor(process.env.MOCK_VERIFICATION, seed.verification)
    : seed.verification,
  companySetup: seed.companySetup,
  stages: seed.stages,
  tags: seed.tags,
  disqualificationReasons: seed.disqualificationReasons,
  applicantSettings: seed.applicantSettings,
  emailTemplates: seed.emailTemplates,
  emailSettings: seed.emailSettings,
  offerTemplates: contractTemplates([seed.hiringMe.user_id, 'Jerry Demo']),
  /** Not in the API yet: the person's email signatures. Empty until they make one. */
  signatures: [],
  deletedSignatures: [],
  mailbox: seed.mailbox,
  /** Not in the API yet: the person's booking links and hours. Empty until they make one. */
  bookingLinks: seed.bookingLinks,
  availability: seed.availability,
  /**
   * How the next mailbox connection ends: `ok`, `partial` (calendar access not
   * granted) or `fail`. Set it with PUT /__mock/mailbox-outcome {"outcome": …}
   * or MOCK_MAILBOX_OUTCOME, to see each of Figma's three banners.
   */
  mailboxOutcome: process.env.MOCK_MAILBOX_OUTCOME ?? 'ok',
  applications: seed.applications,
  members: {},
  // Per application: notes, emails, interviews and the timeline, rolled on first read.
  extras: {},
})

const ok = (data, meta = {}) => ({
  status: 200,
  body: { data, meta: { request_id: rid(), ...meta } },
})
const fail = (status, code, message, details) => ({
  status,
  body: { error: { code, message, details }, meta: { request_id: rid() } },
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
  ['GET', '/hiring/candidates', (_p, q) => ok(candidatePage(db, q))],
  [
    'GET',
    '/jobs/:id/applications/:appId/others',
    ({ id, appId }) => {
      const app = appOf(id, appId)
      return app ? ok(otherApplications(db, app)) : fail(404, 'NOT_FOUND', 'application not found')
    },
  ],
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
  // Rename or pin. A name another template has is refused, as the API does.
  [
    'PATCH',
    '/hiring/templates/:id',
    ({ id }, _q, body) => {
      const found = db.templates.find((t) => t.id === id)
      if (!found) return fail(404, 'NOT_FOUND', 'template not found')
      const name = typeof body?.name === 'string' ? body.name.trim() : undefined
      if (
        name &&
        db.templates.some((t) => t.id !== id && t.name.toLowerCase() === name.toLowerCase())
      )
        return fail(400, 'VALIDATION', 'a template with this name already exists')
      if (name) found.name = name
      if (typeof body?.pinned === 'boolean') found.pinned = body.pinned
      found.updated_at = now()
      return ok(found)
    },
  ],
  // A copy is the caller's, unpinned and unused, called "<name> (copy)".
  [
    'POST',
    '/hiring/templates/:id/duplicate',
    ({ id }, _q, body) => {
      const source = db.templates.find((t) => t.id === id)
      if (!source) return fail(404, 'NOT_FOUND', 'template not found')
      const copy = {
        ...structuredClone(source),
        id: `t-${randomUUID().slice(0, 8)}`,
        name: body?.name || `${source.name} (copy)`,
        created_by: db.me.id,
        pinned: false,
        use_count: 0,
        last_used_at: null,
        updated_at: now(),
      }
      db.templates.push(copy)
      return ok(copy)
    },
  ],
  [
    'GET',
    '/hiring/templates/:id/export',
    ({ id }) => {
      const found = db.templates.find((t) => t.id === id)
      if (!found) return fail(404, 'NOT_FOUND', 'template not found')
      return ok({ version: 1, kind: found.kind, name: found.name, payload: found.payload })
    },
  ],
  // Only the creator may delete a template.
  [
    'DELETE',
    '/hiring/templates/:id',
    ({ id }) => {
      const found = db.templates.find((t) => t.id === id)
      if (!found) return fail(404, 'NOT_FOUND', 'template not found')
      if (found.created_by !== db.me.id)
        return fail(403, 'FORBIDDEN', 'you can only delete templates you created')
      db.templates = db.templates.filter((t) => t.id !== id)
      return ok({ id })
    },
  ],

  ['GET', '/hiring/tags', () => ok(db.tags)],
  [
    'POST',
    '/hiring/tags',
    (_p, _q, body) => {
      const tag = { id: randomUUID(), name: body.name, color: body.color }
      db.tags = [...db.tags, tag]
      return ok(tag)
    },
  ],
  ['GET', '/hiring/disqualification-reasons', () => ok(db.disqualificationReasons)],
  ['GET', '/hiring/applicant-settings', () => ok(db.applicantSettings)],
  ['GET', '/hiring/email-templates', () => ok(db.emailTemplates)],
  ['POST', '/hiring/email-templates', (_p, _q, body) => saveEmailTemplate(null, body)],
  ['PUT', '/hiring/email-templates/:id', ({ id }, _q, body) => saveEmailTemplate(id, body)],
  [
    'DELETE',
    '/hiring/email-templates/:id',
    ({ id }) => {
      db.emailTemplates = db.emailTemplates.filter((t) => t.id !== id)
      return ok({})
    },
  ],
  // Not in the API yet: the person's own email signatures.
  ['GET', '/hiring/signatures', () => ok(db.signatures)],
  ['POST', '/hiring/signatures', (_p, _q, body) => saveSignature(null, body)],
  ['PATCH', '/hiring/signatures/:id', ({ id }, _q, body) => saveSignature(id, body)],
  [
    'DELETE',
    '/hiring/signatures/:id',
    ({ id }) => {
      const at = db.signatures.findIndex((s) => s.id === id)
      if (at < 0) return fail(404, 'NOT_FOUND', 'signature not found')
      db.deletedSignatures.push({ at, signature: db.signatures.splice(at, 1)[0] })
      return ok({})
    },
  ],
  [
    'POST',
    '/hiring/signatures/:id/restore',
    ({ id }) => {
      const found = db.deletedSignatures.find((d) => d.signature.id === id)
      if (!found) return fail(404, 'NOT_FOUND', 'signature not found')
      db.deletedSignatures = db.deletedSignatures.filter((d) => d !== found)
      // Another may have been made the default since.
      if (db.signatures.some((s) => s.is_default)) found.signature.is_default = false
      db.signatures.splice(found.at, 0, found.signature)
      return ok(found.signature)
    },
  ],
  ['GET', '/hiring/email-settings', () => ok(db.emailSettings)],
  [
    'PUT',
    '/hiring/email-settings',
    (_p, _q, body) => ok(Object.assign(db.emailSettings, { reply_to: body.reply_to ?? '' })),
  ],
  // Not in the API yet: connecting the person's own mailbox and calendar.
  ['GET', '/hiring/mailbox', () => ok(db.mailbox)],
  ['POST', '/hiring/mailbox', (_p, _q, body) => connectMailbox(body.provider)],
  [
    'DELETE',
    '/hiring/mailbox',
    () => ok(Object.assign(db.mailbox, { provider: '', email: '', mail: false, calendar: false })),
  ],
  [
    'PUT',
    '/__mock/mailbox-outcome',
    (_p, _q, body) => {
      db.mailboxOutcome = ['ok', 'partial', 'fail'].includes(body.outcome) ? body.outcome : 'ok'
      return ok({ outcome: db.mailboxOutcome })
    },
  ],

  // Not in the API yet: the person's booking links and hours.
  ['GET', '/hiring/booking-links', () => ok(db.bookingLinks)],
  [
    'POST',
    '/hiring/booking-links',
    (_p, _q, body) => {
      if (db.bookingLinks.some((l) => l.slug === body.slug))
        return fail(409, 'CONFLICT', 'You already have a booking link with this address')
      const link = { ...body, id: `link-${randomUUID().slice(0, 8)}` }
      db.bookingLinks.push(link)
      return ok(link)
    },
  ],
  [
    'PATCH',
    '/hiring/booking-links/:linkId',
    ({ linkId }, _q, body) => {
      const link = db.bookingLinks.find((l) => l.id === linkId)
      if (!link) return fail(404, 'NOT_FOUND', 'booking link not found')
      if (db.bookingLinks.some((l) => l !== link && l.slug === body.slug))
        return fail(409, 'CONFLICT', 'You already have a booking link with this address')
      return ok(Object.assign(link, body))
    },
  ],
  ['GET', '/hiring/availability', () => ok(db.availability)],
  [
    'PUT',
    '/hiring/availability',
    (_p, _q, body) => {
      db.availability = body
      return ok(body)
    },
  ],

  // A company invite. As in the API, it carries an address only: no job, no level.
  [
    'POST',
    '/organizations/invites',
    (_p, _q, body) => {
      const email = String(body.email ?? '')
        .trim()
        .toLowerCase()
      if (!email.includes('@')) return fail(400, 'VALIDATION_FAILED', 'Enter a valid email address')
      const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      return ok({ email, expires_at: expires.toISOString() })
    },
  ],

  ['GET', '/organization/verification', () => ok(db.verification)],
  [
    'POST',
    '/organization/verification',
    (_p, _q, body) => {
      const { refused, state } = submitVerification(db.verification, body)
      if (refused) return fail(refused.status, refused.code, refused.message, refused.details)
      db.verification = verificationFor(state, seed.verification)
      return ok(db.verification)
    },
  ],
  [
    'PUT',
    '/__mock/verification',
    (_p, _q, body) => {
      if (!VERIFICATION_STATES.includes(body.state)) {
        return fail(400, 'VALIDATION_ERROR', `state is one of ${VERIFICATION_STATES.join(', ')}`)
      }
      db.verification = verificationFor(body.state, seed.verification)
      return ok(db.verification)
    },
  ],
  // Google Places, when NEXT_PUBLIC_GOOGLE_PLACES_URL points here (dev.mjs).
  [
    'POST',
    '/__mock/google/places:autocomplete',
    (_p, _q, body) => ({ status: 200, body: findPlaces(body.input) }),
  ],
  ['GET', '/__mock/google/places/:id', () => ({ status: 200, body: placeDetails })],
  ['GET', '/onboarding/status', () => ok(seed.onboardingStatus)],
  ['GET', '/countries', () => ok(seed.countries)],
  ['GET', '/organization/agreements', () => ok(db.companySetup)],

  ['GET', '/jobs/counts', () => ok(jobCounts())],
  ['GET', '/jobs', (_p, q) => ok(filterJobs(q).map(listRow), { has_more: false })],
  // A status change for many jobs at once, not all-or-nothing: each job moved
  // is listed in `done`, each one that wasn't in `skipped` with the reason.
  [
    'POST',
    '/jobs/bulk',
    (_p, _q, body) => {
      const next = {
        pause: 'paused',
        resume: 'published',
        close: 'closed',
        reopen: 'published',
        archive: 'archived',
        to_draft: 'draft',
      }[body.action]
      if (!next) return fail(422, 'VALIDATION_FAILED', 'Unknown bulk action')
      const ids = Array.isArray(body.ids) ? body.ids : []
      const done = []
      const skipped = []
      for (const id of ids) {
        const job = db.jobs.find((j) => j.id === id)
        if (!job) {
          skipped.push({ id, reason: 'Job not found' })
          continue
        }
        done.push({ id, before: job.status, after: next })
        job.status = next
        job.revision += 1
        job.updated_at = now()
        if (next === 'published') job.published_at ??= now()
      }
      return ok({ action: body.action, done, skipped })
    },
  ],
  [
    'POST',
    '/jobs',
    (_p, _q, body) => {
      const refused = refuseMarkets(body)
      if (refused) return refused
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
  // A job's application form: the default questions until a PUT replaces them.
  [
    'GET',
    '/jobs/:id/application-form',
    ({ id }) => {
      const job = db.jobs.find((j) => j.id === id)
      if (!job) return fail(404, 'NOT_FOUND', 'job not found')
      const form = db.forms[id] ?? { questions: seed.defaultFormQuestions(), declarations: [] }
      return ok({
        job_id: id,
        job_revision: job.revision,
        automated_screening_enabled: false,
        warnings: [],
        ...structuredClone(form),
      })
    },
  ],
  [
    'PUT',
    '/jobs/:id/application-form',
    ({ id }, _q, body) => {
      const job = db.jobs.find((j) => j.id === id)
      if (!job) return fail(404, 'NOT_FOUND', 'job not found')
      if (job.status !== 'draft') {
        return fail(409, 'CONFLICT', "only a draft job's application form can change")
      }
      // The whole form is replaced; new questions get an id, and positions follow the order sent.
      const questions = (body.questions ?? []).map((question, position) => ({
        ...question,
        id: question.id ?? randomUUID(),
        position,
      }))
      db.forms[id] = { questions, declarations: body.declarations ?? [] }
      job.revision += 1
      job.updated_at = now()
      return ok({ job_id: id, job_revision: job.revision, ...structuredClone(db.forms[id]) })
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
  // A copy is a new draft owned by the caller, with the same title and team,
  // no applicants, and the job it came from recorded (hiring API answers, Q31/Q41).
  [
    'POST',
    '/jobs/:id/duplicate',
    ({ id }) => {
      const source = db.jobs.find((j) => j.id === id)
      if (!source) return fail(404, 'NOT_FOUND', 'job not found')
      const copy = {
        ...structuredClone(source),
        id: randomUUID(),
        job_code: `JOB-${String(db.jobs.length + 1).padStart(4, '0')}`,
        status: 'draft',
        revision: 1,
        source_job_id: source.id,
        created_by: db.me.id,
        applicant_count: 0,
        new_applicant_count: 0,
        published_at: null,
        created_at: now(),
        updated_at: now(),
      }
      db.jobs.unshift(copy)
      // The caller now owns the copy, so they leave its team list (the API refuses the creator there).
      db.members[copy.id] = structuredClone(membersOf(source.id)).filter(
        (m) => m.user_id !== copy.created_by,
      )
      return ok({ id: copy.id })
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
  // The published job's links. They open this app's own public job page, below.
  [
    'GET',
    '/jobs/:id/share-kit',
    ({ id }, _q, _body, headers) => {
      const job = db.jobs.find((j) => j.id === id)
      if (!job) return fail(404, 'NOT_FOUND', 'job not found')
      // As on the real server: only a job candidates can reach has links.
      if (!['published', 'paused'].includes(job.status))
        return fail(409, 'CONFLICT', 'publish the job to get its share links')
      const url = `http://${headers['x-forwarded-host'] ?? 'localhost:3000'}/j/${id}`
      const share = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${url}?src=linkedin`)}`
      return ok({ job_url: url, links: [{ channel: 'linkedin', label: 'LinkedIn', url: share }] })
    },
  ],
  // The job as candidates see it. Here its public id is its own id.
  // The company's careers page: its published jobs, newest first. As on the real server, a job with
  // "Show on career page" off or a closing date that has passed is left out, and the cursor is there only when more follow.
  [
    'GET',
    '/public/companies/:slug',
    ({ slug }, query) => {
      if (slug.toLowerCase() !== db.hiringMe.company_slug)
        return fail(404, 'NOT_FOUND', 'company not found')
      const open = db.jobs
        .filter((job) => job.status === 'published' && job.show_on_career_page !== false)
        .filter((job) => !job.closing_date || job.closing_date >= now().slice(0, 10))
        .sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)))
      const start = Number(query.get('cursor') ?? 0)
      const end = start + Math.min(Number(query.get('limit') ?? 20), 50)
      return ok({
        slug: db.hiringMe.company_slug,
        name: db.hiringMe.company_name,
        about: 'Northwind Studio designs and builds software for small teams.',
        teams: [...new Set(open.map((job) => job.department_name).filter(Boolean))].sort(),
        total: open.length,
        jobs: open.slice(start, end).map((job) => ({
          public_id: job.id,
          title: job.title,
          team: job.department_name ?? '',
          location: job.location_text || undefined,
          workplace_type: job.workplace_type || undefined,
          employment_type: job.employment_type || undefined,
          published_at: job.published_at,
          closing_date: job.closing_date || undefined,
          url: `/j/${job.id}`,
        })),
        next_cursor: end < open.length ? String(end) : undefined,
      })
    },
  ],
  [
    'GET',
    '/public/jobs/:id',
    ({ id }) => {
      const job = db.jobs.find((j) => j.id === id && j.published_at)
      if (!job) return fail(404, 'NOT_FOUND', 'job not found')
      const form = db.forms[id] ?? { questions: seed.defaultFormQuestions() }
      const named = (list, key) => list?.find((item) => item.id === key)?.name
      return ok({
        public_id: id,
        state: job.status === 'published' ? 'open' : job.status,
        accepting: job.status === 'published',
        // None for a job open Anywhere, as on the real server.
        markets:
          job.location_mode === 'specific_area'
            ? [...new Set(job.markets.map((market) => market.market_code))]
            : [],
        consent_required: job.lawful_basis === 'consent',
        job: {
          ...job,
          company: db.hiringMe.company_name,
          department: job.department_name,
          seniority: named(db.catalog.seniority_levels, job.seniority_level_id),
          experience: named(db.catalog.experience_ranges, job.experience_range_id),
          skills: (job.skills ?? []).map((skill) => skill.name ?? skill.custom_label),
          pay: job.pay?.visible && job.pay.min ? job.pay : undefined,
          questions: structuredClone(form.questions),
        },
      })
    },
  ],
  // Applying: each file goes to its own URL first, then the answers. Nothing is
  // kept, but answers the real server would refuse for their form are refused here too.
  [
    'POST',
    '/public/jobs/:id/uploads',
    (_p, _q, _body, headers) => {
      const token = `up-${++uploadCount}`
      const url = `http://${headers['x-forwarded-host'] ?? headers.host}/api/v1/public/uploads/${token}`
      return ok({ url, method: 'PUT', headers: {}, token })
    },
  ],
  ['PUT', '/public/uploads/:token', () => ok({})],
  [
    'POST',
    '/public/jobs/:id/applications',
    ({ id }, _q, body) => {
      // The real server always wants a country, and "EU" is not one.
      if (!/^[A-Z]{2}$/.test(body.candidate_country ?? '') || body.candidate_country === 'EU')
        return fail(400, 'VALIDATION_ERROR', 'Choose your country.')
      const questions = db.forms[id]?.questions ?? seed.defaultFormQuestions()
      const wrong = questions.find((question) => {
        const answer = body.answers?.[question.id]
        if (answer === undefined || answer === '') return false
        if (question.type === 'number') return typeof answer !== 'number'
        const form = ANSWER_FORMS[question.type]
        return form ? !form.test(answer) : false
      })
      return wrong
        ? fail(400, 'VALIDATION_ERROR', `The answer to "${wrong.label}" isn't valid.`)
        : ok({ id: `application-${++uploadCount}` })
    },
  ],
  ['GET', '/jobs/:id/publish-check', () => ok({ blocking: [], warnings: [], gates: [] })],
  ['GET', '/jobs/:id/stages', ({ id }) => ok(stagesOf(id))],
  ['GET', '/jobs/:id/applications', ({ id }, q) => ok(applicationPage(id, q))],
  // The chosen candidates as a file. The API also writes it to the audit log.
  [
    'POST',
    '/jobs/:id/applications/export',
    ({ id }, _q, body) => {
      if (!db.hiringMe.permissions.includes('job.export'))
        return fail(403, 'FORBIDDEN', 'you cannot export candidates')
      const rows = (body.application_ids ?? []).flatMap((appId) => {
        const app = appOf(id, appId)
        if (!app) return []
        return {
          name: app.name,
          email: app.email,
          stage: db.stages.find((s) => s.id === app.stage_id)?.name ?? '',
          country: app.country,
          submitted_at: app.submitted_at,
        }
      })
      if (rows.length === 0) return fail(404, 'NOT_FOUND', 'not found')
      if (body.format === 'json') return ok(rows)
      const cell = (value) => {
        const safe = /^\s*[=+\-@]/.test(value) ? `'${value}` : value
        return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
      }
      const lines = rows.map((row) =>
        [row.name, row.email, row.stage, row.country, row.submitted_at.slice(0, 10)]
          .map(cell)
          .join(','),
      )
      return {
        status: 200,
        type: 'text/csv; charset=utf-8',
        raw: ['Name,Email,Stage,Country,Applied on', ...lines, ''].join('\n'),
      }
    },
  ],
  [
    'POST',
    '/jobs/:id/applications/bulk/stage',
    ({ id }, _q, body) => {
      const ids = body.application_ids ?? []
      return ok(
        ids.map((appId) => ({
          application_id: appId,
          ok: Boolean(moveStage(id, appId, body)),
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
      const app = moveStage(id, appId, body)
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
      const before = app.tag_ids ?? []
      app.tag_ids = (body.tag_ids ?? []).filter((tagId) => db.tags.some((t) => t.id === tagId))
      const named = (ids, not) =>
        db.tags.filter((t) => ids.includes(t.id) && !not.includes(t.id)).map((t) => t.name)
      const added = named(app.tag_ids, before)
      const removed = named(before, app.tag_ids)
      if (added.length + removed.length > 0) {
        logEvent(extrasOf(id, app), 'tags_changed', { added, removed })
      }
      return ok(db.tags.filter((t) => app.tag_ids.includes(t.id)))
    },
  ],
  [
    'PUT',
    '/jobs/:id/applications/:appId/assignees',
    ({ id, appId }, _q, body) => {
      const app = appOf(id, appId)
      if (!app) return fail(404, 'NOT_FOUND', 'application not found')
      const wanted = [...new Set(body.user_ids ?? [])]
      const before = app.assignee_ids ?? []
      if (wanted.some((who) => !db.people.some((p) => p.user_id === who))) {
        return fail(400, 'VALIDATION_ERROR', 'choose people of your company')
      }
      // Longest there first, as the server answers.
      const added = wanted.filter((who) => !before.includes(who))
      const removed = before.filter((who) => !wanted.includes(who))
      app.assignee_ids = [...before.filter((who) => wanted.includes(who)), ...added]
      if (added.length + removed.length > 0) {
        logEvent(extrasOf(id, app), 'assignees_changed', { added, removed })
      }
      return ok(app.assignee_ids)
    },
  ],
  // Not in the API yet, down to restore: editing a candidate, moving them to another job, and deleting them.
  [
    'PATCH',
    '/jobs/:id/applications/:appId',
    ({ id, appId }, _q, body) => {
      const app = appOf(id, appId)
      if (!app) return fail(404, 'NOT_FOUND', 'application not found')
      if (!body.name?.trim() || !body.email?.trim())
        return fail(400, 'VALIDATION_ERROR', 'A candidate needs a name and an email.')
      if (alreadyIn(id, { id: appId, email: body.email.trim() }))
        return fail(409, 'CONFLICT', 'Someone else in this job has that email address.')
      const before = { name: app.name, email: app.email, phone: app.detail.phone ?? '' }
      const after = {
        name: body.name.trim(),
        email: body.email.trim(),
        phone: body.phone?.trim() ?? '',
      }
      const changes = Object.keys(after)
        .filter((field) => after[field] !== before[field])
        .map((field) => ({ field, from: before[field], to: after[field] }))
      // Rolled before the change, so the made-up history is of who they were.
      const extras = extrasOf(id, app)
      app.name = after.name
      app.email = after.email
      app.detail.phone = after.phone
      if (changes.length > 0) logEvent(extras, 'candidate_edited', { changes })
      return ok(applicationDetail(id, app))
    },
  ],
  [
    'POST',
    '/jobs/:id/applications/:appId/job',
    ({ id, appId }, _q, body) => {
      const app = appOf(id, appId)
      const to = db.jobs.find((j) => j.id === body.job_id)
      if (!app || !to) return fail(404, 'NOT_FOUND', 'application or job not found')
      if (alreadyIn(to.id, app)) return fail(409, 'CONFLICT', ALREADY_IN)
      // Rolled before the move, so the made-up history is of the job it was in.
      extrasOf(id, app)
      const { stage_id, status, decided_at, disqualify_reason, status_note } = app
      app.detail.came_from = {
        job_id: id,
        was: { stage_id, status, decided_at, disqualify_reason, status_note },
      }
      Object.assign(app, {
        stage_id: db.stages[0].id,
        status: 'in_review',
        decided_at: undefined,
        disqualify_reason: '',
        status_note: '',
      })
      takeApplication(id, appId)
      putApplication(to.id, app)
      return ok({})
    },
  ],
  // What they applied with, and nothing the team added: no stage, tags, notes, emails or offers.
  [
    'POST',
    '/jobs/:id/applications/:appId/copy',
    ({ id, appId }, _q, body) => {
      const app = appOf(id, appId)
      const to = db.jobs.find((j) => j.id === body.job_id)
      if (!app || !to) return fail(404, 'NOT_FOUND', 'application or job not found')
      if (alreadyIn(to.id, app)) return fail(409, 'CONFLICT', ALREADY_IN)
      const detail = structuredClone(app.detail)
      delete detail.came_from
      delete detail.contact_info
      const copy = {
        ...structuredClone(app),
        id: `${to.id}-copy-${randomUUID()}`,
        stage_id: db.stages[0].id,
        status: 'in_review',
        decided_at: undefined,
        disqualify_reason: '',
        status_note: '',
        opened: false,
        followed: false,
        note_count: 0,
        tag_ids: [],
        assignee_ids: [],
        detail,
      }
      putApplication(to.id, copy)
      return ok({ id: copy.id })
    },
  ],
  [
    'DELETE',
    '/jobs/:id/applications/:appId/job',
    ({ id, appId }) => {
      const app = appOf(id, appId)
      const from = app?.detail.came_from
      if (!from) return fail(404, 'NOT_FOUND', 'there is no move to undo')
      Object.assign(app, from.was)
      delete app.detail.came_from
      takeApplication(id, appId)
      putApplication(from.job_id, app)
      return ok({})
    },
  ],
  [
    'DELETE',
    '/jobs/:id/applications/:appId',
    ({ id, appId }) => {
      const app = takeApplication(id, appId)
      if (!app) return fail(404, 'NOT_FOUND', 'application not found')
      deletedApplications.set(appId, { jobId: id, app })
      return ok({})
    },
  ],
  [
    'POST',
    '/jobs/:id/applications/:appId/restore',
    ({ appId }) => {
      const gone = deletedApplications.get(appId)
      if (!gone) return fail(404, 'NOT_FOUND', 'application not found')
      deletedApplications.delete(appId)
      putApplication(gone.jobId, gone.app)
      return ok({})
    },
  ],
  // Not in the API yet: what the team added to the contact details.
  [
    'PUT',
    '/jobs/:id/applications/:appId/contact-info',
    ({ id, appId }, _q, body) => {
      const app = appOf(id, appId)
      if (!app) return fail(404, 'NOT_FOUND', 'application not found')
      const before = app.detail.contact_info ?? []
      const after = body.contact_info ?? []
      app.detail.contact_info = after
      const log = (action, item) =>
        logEvent(extrasOf(id, app), 'contact_info_changed', {
          action,
          what: CONTACT_WORDS[item.type],
        })
      for (const item of after) {
        const old = before.find((one) => one.id === item.id)
        if (!old) log('added', item)
        else if (old.value !== item.value) log('changed', item)
      }
      for (const old of before) if (!after.some((one) => one.id === old.id)) log('removed', old)
      return ok(after)
    },
  ],
  ['PUT', '/jobs/:id/applications/:appId/follow', ({ id, appId }) => setFollow(id, appId, true)],
  [
    'DELETE',
    '/jobs/:id/applications/:appId/follow',
    ({ id, appId }) => setFollow(id, appId, false),
  ],
  ...candidateRoutes(),
]

/** The panel's tabs and files, from candidate-detail.mjs. */
function candidateRoutes() {
  const withExtras = (handler) => (params, q, body) => {
    const app = appOf(params.id, params.appId)
    if (!app) return fail(404, 'NOT_FOUND', 'application not found')
    return handler(extrasOf(params.id, app), app, params, body ?? {}, q)
  }
  return [
    [
      'GET',
      '/jobs/:id/applications/:appId/activity',
      withExtras((x) => ok({ items: x.activity, next_cursor: '' })),
    ],
    // `full` says the server also keeps who can see a note, mentions, files and
    // deleted notes, none of which the real API does yet.
    ['GET', '/jobs/:id/applications/:appId/notes', withExtras((x) => ok(x.notes, { full: true }))],
    [
      'POST',
      '/jobs/:id/applications/:appId/notes/read',
      withExtras((x) => {
        for (const note of x.notes) note.unread = false
        return ok({})
      }),
    ],
    [
      'POST',
      '/jobs/:id/applications/:appId/notes/:noteId/restore',
      withExtras((x, app, { noteId }) => {
        const note = x.deletedNotes?.find((n) => n.id === noteId)
        if (!note) return fail(404, 'NOT_FOUND', 'note not found')
        x.deletedNotes = x.deletedNotes.filter((n) => n.id !== noteId)
        x.notes.push(note)
        x.notes.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        app.note_count = x.notes.length
        return ok(note)
      }),
    ],
    [
      'POST',
      '/jobs/:id/applications/:appId/note-attachments',
      withExtras(async (x, app, _p, body) => {
        const file = body.form?.get('file')
        if (!file) return fail(422, 'VALIDATION_FAILED', 'no file')
        const saved = {
          id: `${app.id}-file-${randomUUID().slice(0, 8)}`,
          filename: file.name,
          content_type: file.type,
          size: file.size,
        }
        x.noteFiles ??= {}
        x.noteFiles[saved.id] = { ...saved, raw: Buffer.from(await file.arrayBuffer()) }
        return ok(saved)
      }),
    ],
    [
      'GET',
      '/jobs/:id/applications/:appId/note-attachments/:fileId',
      withExtras((x, _app, { id, appId, fileId }) => {
        const file = x.noteFiles?.[fileId]
        if (!file) return fail(404, 'NOT_FOUND', 'file not found')
        return ok({
          url: `/api/v1/mock-note-files/${[id, appId, fileId].map(encodeURIComponent).join('/')}`,
          filename: file.filename,
          expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
        })
      }),
    ],
    [
      'GET',
      '/mock-note-files/:id/:appId/:fileId',
      withExtras((x, _app, { fileId }) => {
        const file = x.noteFiles?.[fileId]
        if (!file) return fail(404, 'NOT_FOUND', 'file not found')
        return { status: 200, type: file.content_type || 'application/octet-stream', raw: file.raw }
      }),
    ],
    [
      'POST',
      '/jobs/:id/applications/:appId/notes',
      withExtras((x, app, _p, body) => {
        const note = {
          id: `${app.id}-note-${randomUUID().slice(0, 8)}`,
          author_id: db.hiringMe.user_id,
          body: String(body.body ?? ''),
          mine: true,
          created_at: now(),
          updated_at: now(),
          ...noteExtras(x, body),
        }
        x.notes.unshift(note)
        app.note_count = x.notes.length
        logEvent(x, 'note_added', { note_id: note.id })
        return ok(note)
      }),
    ],
    [
      'PATCH',
      '/jobs/:id/applications/:appId/notes/:noteId',
      withExtras((x, _app, { noteId }, body) => {
        const note = x.notes.find((n) => n.id === noteId)
        if (!note) return fail(404, 'NOT_FOUND', 'note not found')
        Object.assign(note, { body: String(body.body ?? note.body), updated_at: now() })
        Object.assign(note, noteExtras(x, body, note))
        logEvent(x, 'note_edited', { note_id: note.id })
        return ok(note)
      }),
    ],
    [
      'DELETE',
      '/jobs/:id/applications/:appId/notes/:noteId',
      withExtras((x, app, { noteId }) => {
        // Kept aside for Undo.
        x.deletedNotes = [...(x.deletedNotes ?? []), ...x.notes.filter((n) => n.id === noteId)]
        x.notes = x.notes.filter((n) => n.id !== noteId)
        app.note_count = x.notes.length
        logEvent(x, 'note_deleted', { note_id: noteId })
        return ok({})
      }),
    ],
    [
      'GET',
      '/jobs/:id/applications/:appId/emails',
      withExtras((x) => {
        // A scheduled email goes once its time comes.
        for (const mail of x.emails)
          if (mail.status === 'scheduled' && mail.scheduled_at <= now())
            Object.assign(mail, { status: 'sent', sent_at: mail.scheduled_at })
        return ok(x.emails)
      }),
    ],
    // Stops a scheduled email.
    [
      'DELETE',
      '/jobs/:id/applications/:appId/emails/:messageId',
      withExtras((x, _app, { messageId }) => {
        const mail = x.emails.find((item) => item.id === messageId)
        if (!mail) return fail(404, 'NOT_FOUND', 'message not found')
        if (mail.status !== 'scheduled') return fail(409, 'CONFLICT', 'it has already gone')
        mail.status = 'cancelled'
        return ok(mail)
      }),
    ],
    // Not in the API yet: a copy of a sent email, to teammates only.
    [
      'POST',
      '/jobs/:id/applications/:appId/emails/:messageId/forward',
      withExtras((x, _app, { messageId }, body) => {
        const mail = x.emails.find((item) => item.id === messageId)
        if (!mail) return fail(404, 'NOT_FOUND', 'message not found')
        if (mail.status !== 'sent') return fail(409, 'CONFLICT', 'it has not been sent')
        const ids = body.user_ids ?? []
        const to = db.people.filter((person) => ids.includes(person.user_id))
        if (!ids.length || to.length !== ids.length)
          return fail(422, 'VALIDATION_FAILED', 'choose people on the team')
        logEvent(x, 'message_forwarded', {
          message_id: messageId,
          to_names: to.map((person) => person.name),
          note: String(body.note ?? ''),
        })
        return ok({})
      }),
    ],
    // Files uploaded for an email that hasn't gone yet.
    [
      'GET',
      '/jobs/:id/applications/:appId/email-attachments',
      withExtras((x) => ok(x.mailFiles ?? [])),
    ],
    [
      'POST',
      '/jobs/:id/applications/:appId/email-attachments',
      withExtras((x, app, _p, body) => {
        const file = body.form?.get('file')
        if (!file) return fail(422, 'VALIDATION_FAILED', 'no file')
        const saved = {
          id: `${app.id}-mailfile-${randomUUID().slice(0, 8)}`,
          filename: file.name,
          content_type: file.type,
          size: file.size,
        }
        x.mailFiles = [...(x.mailFiles ?? []), saved]
        return ok(saved)
      }),
    ],
    [
      'DELETE',
      '/jobs/:id/applications/:appId/email-attachments/:fileId',
      withExtras((x, _app, { fileId }) => {
        x.mailFiles = (x.mailFiles ?? []).filter((f) => f.id !== fileId)
        return ok({})
      }),
    ],
    [
      'POST',
      '/jobs/:id/applications/:appId/emails',
      withExtras((x, app, _p, body) => ok(queueEmail(x, app, body))),
    ],
    ['GET', '/jobs/:id/applications/:appId/interviews', withExtras((x) => ok(x.interviews))],
    [
      'POST',
      '/jobs/:id/applications/:appId/interviews',
      withExtras((x, app, { id }, body) => {
        const job = db.jobs.find((j) => j.id === id)
        const minutes = Number(body.duration_minutes) || 30
        const interview = {
          id: `${app.id}-interview-${randomUUID().slice(0, 8)}`,
          job_id: id,
          application_id: app.id,
          candidate_name: app.name,
          job_title: job?.title,
          job_code: job?.job_code,
          kind: body.kind ?? 'video',
          location: body.location ?? '',
          notes: body.notes ?? '',
          starts_at: body.starts_at,
          ends_at: new Date(Date.parse(body.starts_at) + minutes * 60_000).toISOString(),
          duration_minutes: minutes,
          timezone: body.timezone ?? 'Europe/London',
          interviewer_ids: body.interviewer_ids ?? [],
          status: 'scheduled',
          created_by: db.hiringMe.user_id,
        }
        Object.assign(interview, eventExtras(app, body, interview))
        x.interviews.push(interview)
        logEvent(x, 'interview_scheduled', {
          interview_id: interview.id,
          starts_at: interview.starts_at,
          kind: interview.kind,
        })
        return ok(interview)
      }),
    ],
    [
      'PATCH',
      '/jobs/:id/applications/:appId/interviews/:interviewId',
      withExtras((x, _app, { interviewId }, body) => {
        const interview = x.interviews.find((i) => i.id === interviewId)
        if (!interview) return fail(404, 'NOT_FOUND', 'interview not found')
        Object.assign(interview, body)
        Object.assign(interview, eventExtras(_app, body, interview))
        const minutes = Number(interview.duration_minutes) || 30
        interview.ends_at = new Date(
          Date.parse(interview.starts_at) + minutes * 60_000,
        ).toISOString()
        logEvent(x, 'interview_updated', {
          interview_id: interview.id,
          starts_at: interview.starts_at,
        })
        return ok(interview)
      }),
    ],
    [
      'POST',
      '/jobs/:id/applications/:appId/interviews/:interviewId/:action',
      withExtras((x, _app, { interviewId, action }) => {
        const interview = x.interviews.find((i) => i.id === interviewId)
        if (!interview) return fail(404, 'NOT_FOUND', 'interview not found')
        // Not in the API yet: a reminder, and Undo after a cancellation.
        if (action === 'remind') return ok(interview)
        if (action === 'restore') {
          interview.status = 'scheduled'
          return ok(interview)
        }
        interview.status = action === 'complete' ? 'completed' : 'cancelled'
        logEvent(x, action === 'complete' ? 'interview_completed' : 'interview_cancelled', {
          interview_id: interview.id,
          starts_at: interview.starts_at,
        })
        return ok(interview)
      }),
    ],
    // Not in the API yet: the booking links sent to a candidate (lib/applications/events.ts).
    [
      'GET',
      '/jobs/:id/applications/:appId/booking-links',
      withExtras((x) => ok((x.sentLinks ?? []).map(withLink))),
    ],
    [
      'POST',
      '/jobs/:id/applications/:appId/booking-links',
      withExtras((x, app, _p, body) => {
        if (!db.bookingLinks.some((l) => l.id === body.link_id))
          return fail(404, 'NOT_FOUND', 'booking link not found')
        const sent = {
          id: `${app.id}-link-${randomUUID().slice(0, 8)}`,
          link_id: body.link_id,
          sent_at: now(),
          status: 'sent',
        }
        x.sentLinks = [sent, ...(x.sentLinks ?? [])]
        return ok(withLink(sent))
      }),
    ],
    [
      'POST',
      '/jobs/:id/applications/:appId/booking-links/:sentId/:action',
      withExtras((x, _app, { sentId, action }) => {
        const sent = x.sentLinks?.find((l) => l.id === sentId)
        if (!sent) return fail(404, 'NOT_FOUND', 'booking link not found')
        if (action === 'cancel') sent.status = 'cancelled'
        if (action === 'restore') sent.status = 'sent'
        return ok(withLink(sent))
      }),
    ],
    ['GET', '/jobs/:id/applications/:appId/offers', withExtras((x) => ok(x.offers))],
    [
      'POST',
      '/jobs/:id/applications/:appId/offers',
      withExtras((x, app, _p, body) => {
        if (x.offers.some((o) => ['draft', 'sent', 'viewed', 'failed'].includes(o.status)))
          return fail(409, 'CONFLICT', 'the application already has a live offer')
        const offer = {
          id: `${app.id}-offer-${randomUUID().slice(0, 8)}`,
          ...offerFields(body),
          // Not in the API yet: the contract (contracts.mjs).
          document: body.document ?? null,
          details: body.details,
          signers: [],
          collaborator_ids: [],
          status: 'draft',
          expires_at: '',
          created_at: now(),
        }
        x.offers.unshift(offer)
        if (body.send) sendOffer(x, offer, body)
        return ok(offer)
      }),
    ],
    [
      'GET',
      '/jobs/:id/applications/:appId/offers/:offerId/audit',
      withExtras((x, _app, { offerId }) => {
        const offer = x.offers.find((o) => o.id === offerId)
        if (!offer) return fail(404, 'NOT_FOUND', 'offer not found')
        const steps = [
          ['created', offer.created_at],
          ['sent', offer.sent_at],
          ['viewed', offer.viewed_at],
          ['signed', offer.signed_at],
          ['withdrawn', offer.withdrawn_at],
        ]
        return ok(
          steps.flatMap(([type, at], i) => (at ? [{ id: i + 1, type, created_at: at }] : [])),
        )
      }),
    ],
    ...contractRoutes({
      db,
      ok,
      fail,
      withExtras,
      logEvent,
      queueEmail,
      candidateOf(offerId) {
        const appId = offerId.split('-offer-')[0]
        const jobId = Object.keys(db.applications).find((id) => appOf(id, appId))
        const app = jobId && appOf(jobId, appId)
        return app ? { app, x: extrasOf(jobId, app) } : null
      },
      moveToHired(app) {
        const hired = db.stages.find((stage) => stage.key === 'hired')
        Object.assign(app, { stage_id: hired.id, status: 'hired', decided_at: now() })
      },
    }),
    // Not in the API yet: the CV as a parser reads it, for the Parsed view.
    [
      'GET',
      '/jobs/:id/applications/:appId/parsed-resume',
      withExtras((x, app, { id }) => {
        if (!app.has_files) return fail(404, 'NOT_FOUND', 'no parsed resume')
        const job = db.jobs.find((j) => j.id === id)
        return ok(
          makeParsedResume({
            role: app.detail.role ?? job?.title ?? '',
            company: app.detail.company,
            years: app.detail.years,
            cv: x.cv,
          }),
        )
      }),
    ],
    [
      'GET',
      '/jobs/:id/applications/:appId/files/:fileId',
      ({ id, appId, fileId }) => {
        const app = appOf(id, appId)
        if (!app?.has_files || fileId !== `${appId}-cv`)
          return fail(404, 'NOT_FOUND', 'file not found')
        return ok({
          url: `/api/v1/mock-files/${encodeURIComponent(id)}/${encodeURIComponent(appId)}.pdf`,
          filename: `CV - ${app.name}.pdf`,
          expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
        })
      },
    ],
    [
      'GET',
      '/mock-files/:id/:file',
      ({ id, file }) => {
        const app = appOf(id, file.replace(/\.pdf$/, ''))
        if (!app?.has_files) return fail(404, 'NOT_FOUND', 'file not found')
        const job = db.jobs.find((j) => j.id === id)
        return {
          status: 200,
          type: 'application/pdf',
          raw: makeResumePdf({
            name: app.name,
            email: app.email,
            phone: app.detail.phone,
            place: regionName(app.country),
            role: app.detail.role ?? job?.title ?? '',
            company: app.detail.company,
            years: app.detail.years,
            cv: extrasOf(id, app).cv,
          }),
        }
      },
    ],
  ]
}

/** Who can see a note, who it names and its files, where they were sent. */
function noteExtras(extras, body, note = {}) {
  return {
    visibility: body.visibility ?? note.visibility ?? 'everyone',
    mentions: body.mentions ?? note.mentions ?? [],
    attachments: body.attachment_ids
      ? body.attachment_ids
          .map((id) => extras.noteFiles?.[id])
          .filter(Boolean)
          .map((file) => ({
            id: file.id,
            filename: file.filename,
            content_type: file.content_type,
            size: file.size,
          }))
      : (note.attachments ?? []),
  }
}

/**
 * An event's guest list and call link, as the server would work them out. The
 * organizer has accepted; everyone invited is still to answer.
 */
function eventExtras(app, body, event) {
  const meId = event.created_by ?? db.hiringMe.user_id
  const person = (id, role, reply) => {
    const found = db.people.find((p) => p.user_id === id)
    return { user_id: id, name: found?.name, email: found?.email, role, reply }
  }
  const replies = new Map((event.attendees ?? []).map((a) => [a.user_id || a.email, a.reply]))
  const replyOf = (key) => replies.get(key) ?? 'awaiting'
  const internal = event.type === 'internal'
  const link =
    event.kind === 'video' && event.provider !== 'custom'
      ? event.provider === 'microsoft_teams'
        ? `https://teams.example.test/${event.id}`
        : `https://meet.example.test/${event.id}`
      : event.location
  return {
    location: link,
    attendees: [
      person(meId, 'organizer', 'accepted'),
      ...(internal
        ? []
        : [{ name: app.name, email: app.email, role: 'candidate', reply: replyOf(app.email) }]),
      ...(event.interviewer_ids ?? [])
        .filter((id) => id !== meId)
        .map((id) => person(id, 'member', replyOf(id))),
      ...(body.guest_emails ?? event.guest_emails ?? []).map((email) => ({
        email,
        role: 'guest',
        reply: replyOf(email),
      })),
    ],
  }
}

/** A sent link with the link itself, which may have been edited since. */
function withLink(sent) {
  return { ...sent, link: db.bookingLinks.find((l) => l.id === sent.link_id) }
}

const REGIONS = new Intl.DisplayNames(['en-GB'], { type: 'region' })
function regionName(code) {
  try {
    return (code && REGIONS.of(code)) || ''
  } catch {
    return code ?? ''
  }
}

function extrasOf(jobId, app) {
  if (!db.extras[app.id]) {
    const stage = db.stages.find((s) => s.id === app.stage_id)
    db.extras[app.id] = makeCandidateDetail({
      app: { ...app, job_id: jobId },
      rng: seeded(hash(`${app.id}:detail`)),
      people: db.people,
      meId: db.hiringMe.user_id,
      stageName: stage?.name ?? 'Applied',
      stageKey: stage?.key ?? 'applied',
    })
    const job = db.jobs.find((j) => j.id === jobId)
    for (const interview of db.extras[app.id].interviews) {
      interview.job_title = job?.title
      interview.job_code = job?.job_code
    }
    db.extras[app.id].offers.forEach((offer) =>
      seedContract(offer, {
        app,
        company: db.hiringMe.company_name,
        address: db.hiringMe.company_address,
        // Two contracts a job, so the next job starts two states further on.
        n:
          2 * db.jobs.findIndex((other) => other.id === jobId) +
          appsOf(jobId)
            .filter((other) => other.stage_id === app.stage_id)
            .indexOf(app),
        people: db.people,
        jobTitle: job?.title ?? offer.title,
      }),
    )
  }
  return db.extras[app.id]
}

/** A line at the top of the timeline, by the signed-in person. */
function logEvent(extras, type, data = {}) {
  const me = db.people.find((p) => p.user_id === db.hiringMe.user_id)
  const id = Math.max(0, ...extras.activity.map((e) => e.id)) + 1
  extras.activity.unshift({
    id,
    type,
    actor_id: me?.user_id ?? '',
    actor_name: me?.name ?? '',
    created_at: now(),
    data,
  })
}

// Demo candidates (applications.mjs). `detail` holds what only the single
// application read returns.
const CONTACT_WORDS = {
  phone: 'a phone number',
  email: 'an email address',
  website: 'a website',
  linkedin: 'a LinkedIn link',
  x: 'an X link',
  github: 'a GitHub link',
}
const appsOf = (jobId) => db.applications[jobId] ?? []
const appOf = (jobId, appId) => appsOf(jobId).find((a) => a.id === appId)
const ALREADY_IN = 'They have already applied to that job.'

/** One application per email and job, as the server's unique index has it. */
function alreadyIn(jobId, app) {
  const email = app.email.toLowerCase()
  return appsOf(jobId).some((a) => a.id !== app.id && a.email.toLowerCase() === email)
}

/** Deleted here, so Undo can put them back. */
const deletedApplications = new Map()

function countApplicants(jobId, change) {
  const job = db.jobs.find((j) => j.id === jobId)
  if (job) job.applicant_count = Math.max(0, (job.applicant_count ?? 0) + change)
}

function takeApplication(jobId, appId) {
  const app = appOf(jobId, appId)
  if (!app) return null
  db.applications[jobId] = appsOf(jobId).filter((a) => a !== app)
  countApplicants(jobId, -1)
  return app
}

/** The list is newest first. */
function putApplication(jobId, app) {
  db.applications[jobId] = [...appsOf(jobId), app].sort((a, b) =>
    String(b.submitted_at).localeCompare(String(a.submitted_at)),
  )
  countApplicants(jobId, 1)
}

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
    items: page.map((app) => {
      const kind = db.stages.find((stage) => stage.id === app.stage_id)?.key
      // Not in the API yet: where the candidate's offer is, for the list and its menu.
      return kind === 'offer' || db.extras[app.id]
        ? { ...summary(app), offer_status: extrasOf(jobId, app).offers[0]?.status ?? '' }
        : summary(app)
    }),
    counts,
    stage_counts,
    next_cursor: start + limit < rows.length ? String(start + limit) : '',
  }
}

function applicationDetail(jobId, app) {
  const { detail } = app
  const fileId = `${app.id}-cv`
  // Seeded decisions are only in the made-up timeline.
  const decision = ['hired', 'rejected'].includes(app.status)
    ? extrasOf(jobId, app).activity.find((event) => event.type === 'status_changed')
    : null
  const decidedAt = app.decided_at ?? decision?.created_at
  return {
    ...summary(app),
    job_id: jobId,
    can_decide: true,
    decided_at: decidedAt,
    status_note: app.status_note ?? '',
    disqualify_reason: app.disqualify_reason ?? '',
    consent_given_at: app.submitted_at,
    contact_info: detail.contact_info ?? [],
    // Not in the API yet.
    can_edit: true,
    can_change_job: true,
    can_forward: true,
    can_delete: true,
    // Kept a year from the decision.
    retention_until: decidedAt
      ? new Date(Date.parse(decidedAt) + 365 * 86_400_000).toISOString()
      : '',
    tags: db.tags.filter((t) => app.tag_ids.includes(t.id)),
    // The sections and types the real apply form uses, so the panel reads them.
    answers: [
      {
        question_id: 'q-phone',
        label: 'Phone number',
        section: 'personal_information',
        type: 'phone_number',
        value: detail.phone,
      },
      {
        question_id: 'q-role',
        label: 'Current role',
        section: 'profile',
        type: 'short_text',
        value: detail.role ?? '',
      },
      {
        question_id: 'q-company',
        label: 'Current company',
        section: 'profile',
        type: 'short_text',
        value: detail.company,
      },
      {
        question_id: 'q-years',
        label: 'Years of experience',
        section: 'profile',
        type: 'number',
        value: detail.years,
      },
      {
        question_id: 'q-notice',
        label: 'Notice period',
        section: 'profile',
        type: 'short_text',
        value: detail.notice,
      },
      ...app.links
        .filter((link) => link.type === 'website')
        .map((link) => ({
          question_id: 'q-website',
          label: 'Portfolio or website',
          section: 'profile',
          type: 'url',
          value: link.url,
        })),
      {
        question_id: 'q-rtw',
        label: 'Are you authorised to work in the UK?',
        section: 'eligibility',
        type: 'single_choice',
        value: detail.right_to_work.startsWith('Yes') ? 'Yes' : 'No',
      },
      ...extrasOf(jobId, app).screening,
      ...(app.has_files
        ? [
            {
              question_id: 'q-cv',
              label: 'CV',
              section: 'profile',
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

const offerFields = (body) => ({
  title: String(body.title ?? ''),
  body: String(body.body ?? ''),
  compensation: body.compensation ?? '',
  start_date: body.start_date ?? '',
})

function sendOffer(extras, offer, body) {
  const days = body.expires_in_days ?? 7
  offer.status = 'sent'
  offer.sent_at = now()
  offer.expires_at = new Date(Date.now() + days * 86_400_000).toISOString()
  logEvent(extras, 'offer_sent', { offer_id: offer.id })
  return offer
}

/** Not in the API: it moves nobody out of Hired or Disqualified, which are final there. */
/** Saves an email to the candidate's thread, sent now or scheduled (POST …/emails). */
function queueEmail(x, app, body) {
  const message = {
    id: `${app.id}-mail-${randomUUID().slice(0, 8)}`,
    subject: String(body.subject ?? ''),
    body: String(body.body ?? ''),
    status: body.schedule_at ? 'scheduled' : 'sent',
    error: '',
    sender_id: db.hiringMe.user_id,
    template_id: body.template_id ?? '',
    scheduled_at: body.schedule_at ?? '',
    sent_at: body.schedule_at ? '' : now(),
    created_at: now(),
    attachments: (body.attachment_ids ?? [])
      .map((id) => x.mailFiles?.find((f) => f.id === id))
      .filter(Boolean),
    // Not in the API yet.
    signature_html: String(body.signature_html ?? ''),
    cc: body.cc ?? [],
    bcc: body.bcc ?? [],
  }
  x.mailFiles = (x.mailFiles ?? []).filter((f) => !message.attachments.includes(f))
  x.emails.unshift(message)
  logEvent(x, 'message_queued', { message_id: message.id, scheduled: Boolean(body.schedule_at) })
  return message
}

function moveStage(jobId, appId, { stage_id: stageId, reason, note, message, notify } = {}) {
  const app = appOf(jobId, appId)
  const target = db.stages.find((s) => s.id === stageId)
  if (!app || !target) return null
  const from = db.stages.find((s) => s.id === app.stage_id)
  // Rolled before the move, so the made-up history is of the stage it was in.
  const extras = extrasOf(jobId, app)
  app.stage_id = target.id
  app.status =
    target.key === 'hired' ? 'hired' : target.key === 'disqualified' ? 'rejected' : 'in_review'
  app.decided_at = target.final ? now() : undefined
  app.opened = true
  if (from?.id !== target.id) {
    app.disqualify_reason = target.key === 'disqualified' ? (reason ?? '') : ''
    app.status_note = target.key === 'disqualified' ? (note ?? '') : ''
    if (target.final) {
      logEvent(extras, 'status_changed', { to: app.status, reason: reason ?? '' })
    }
    logEvent(extras, 'stage_changed', {
      from_stage_id: from?.id ?? '',
      from_stage: from?.name ?? '',
      to_stage_id: target.id,
      to_stage: target.name,
      to_kind: target.key,
    })
    // A decision emails the candidate: their own message, else the standard
    // one when status emails are on. Not in the API yet: notify false skips it.
    if (target.final && notify !== false) {
      if (message) queueEmail(extras, app, message)
      else if (db.applicantSettings?.send_status_emails) {
        const standard = db.emailTemplates?.find((t) => t.stages.includes(target.key))
        if (standard) queueEmail(extras, app, { subject: standard.subject, body: standard.body })
      }
    }
  }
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

/** One signature at most is the default; the first one made is it. */
function saveSignature(id, body) {
  const found = db.signatures.find((s) => s.id === id)
  if (id && !found) return fail(404, 'NOT_FOUND', 'signature not found')
  const name = String(body.name ?? found?.name ?? '').trim()
  if (!name) return fail(422, 'VALIDATION_FAILED', 'name is required')
  if (name.length > 50) return fail(422, 'VALIDATION_FAILED', 'name is over 50 characters')
  const isDefault = body.is_default ?? found?.is_default ?? db.signatures.length === 0
  const fields = { name, html: String(body.html ?? found?.html ?? ''), is_default: isDefault }
  if (isDefault) for (const other of db.signatures) other.is_default = false
  if (found) return ok(Object.assign(found, fields))
  const signature = { id: `sig-${randomUUID().slice(0, 8)}`, ...fields }
  const after = db.signatures.findIndex((s) => s.id === body.after)
  db.signatures.splice(after + 1, 0, signature)
  return ok(signature)
}

function saveEmailTemplate(id, body) {
  const fields = {
    name: String(body.name ?? '').trim(),
    subject: String(body.subject ?? ''),
    body: String(body.body ?? ''),
    updated_at: now(),
    // Not in the API yet (Figma's Save as template): stages and who can use it.
    ...(Array.isArray(body.stages) ? { stages: body.stages.map(String) } : {}),
    ...(body.visibility === 'me' || body.visibility === 'everyone'
      ? { visibility: body.visibility }
      : {}),
  }
  if (!fields.name) return fail(422, 'VALIDATION_FAILED', 'name is required')
  if (fields.name.length > 50) return fail(422, 'VALIDATION_FAILED', 'name is over 50 characters')
  if (!id) {
    const template = {
      id: `et-${randomUUID().slice(0, 8)}`,
      created_by: db.hiringMe.user_id,
      ...fields,
    }
    db.emailTemplates.unshift(template)
    return ok(template)
  }
  const template = db.emailTemplates.find((t) => t.id === id)
  if (!template) return fail(404, 'NOT_FOUND', 'template not found')
  return ok(Object.assign(template, fields))
}

/** Pretends to finish Google's or Microsoft's consent screen, as `db.mailboxOutcome` says. */
function connectMailbox(provider) {
  if (!['google', 'microsoft'].includes(provider)) {
    return fail(422, 'VALIDATION_FAILED', 'provider must be google or microsoft')
  }
  if (db.mailboxOutcome === 'fail') {
    return fail(502, 'MAILBOX_CONNECT_FAILED', `could not connect to ${provider}`)
  }
  return ok(
    Object.assign(db.mailbox, {
      provider,
      email: db.me.email,
      mail: true,
      calendar: db.mailboxOutcome !== 'partial',
    }),
  )
}

/** The real server takes only the markets it lists: the EU as one, not its countries. */
function refuseMarkets(body) {
  const fields = (body.markets ?? []).flatMap(({ market_code: code }, index) =>
    db.catalog.markets.some((market) => market.code === code)
      ? []
      : [{ path: `markets[${index}].market_code`, message: 'unknown market' }],
  )
  return fields.length > 0
    ? fail(400, 'VALIDATION_ERROR', 'Some fields are not valid.', { fields })
    : null
}

function updateJob(id, body) {
  const job = db.jobs.find((j) => j.id === id)
  if (!job) return fail(404, 'NOT_FOUND', 'job not found')
  const refused = refuseMarkets(body)
  if (refused) return refused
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
    const raw = Buffer.concat(chunks)
    const type = req.headers['content-type'] ?? ''
    try {
      body = type.startsWith('multipart/form-data')
        ? { form: await new Response(raw, { headers: { 'Content-Type': type } }).formData() }
        : raw.length
          ? JSON.parse(raw.toString())
          : undefined
    } catch {
      body = undefined
    }
  }

  const refused = refuseJobWrite(req.method, path, req.headers['if-match'], db.jobs)
  const found = match(req.method, path)
  let result = refused
    ? fail(refused.status, refused.code, refused.message, refused.details)
    : found
      ? await found.handler(found.params, url.searchParams, body ?? {}, req.headers)
      : null
  if (!result) {
    result = req.method === 'GET' ? fail(404, 'NOT_MOCKED', `no mock for GET ${path}`) : ok({})
    console.log(colour(33, `${req.method} ${path}${url.search} → ${result.status} (not mocked)`))
  } else {
    console.log(`${req.method} ${path}${url.search} → ${result.status}`)
  }

  if (DELAY) await new Promise((r) => setTimeout(r, DELAY))
  if (result.raw) {
    res.writeHead(result.status, { 'Content-Type': result.type })
    res.end(result.raw)
    return
  }
  res.writeHead(result.status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(result.body))
}).listen(PORT, () => {
  console.log(`Mock Open HR API on http://localhost:${PORT}/api/v1 (signed in as ${db.me.email})`)
})
