/**
 * Contracts: what an offer's page, its signatures and the candidate's own page
 * need beyond the real API's offers (lib/contracts/contract.ts).
 *
 * Not in the real API yet: the document and its fields, uploaded contracts, the
 * offer's terms, company signers and reminders, collaborators, editing after
 * sending, drawn signatures, a reason for withdrawing, and every undo.
 */
import { randomUUID } from 'node:crypto'

const DAY = 86_400_000
const now = () => new Date().toISOString()
const daysAgo = (n) => new Date(Date.now() - n * DAY).toISOString()

const BODY = `# CONTRACT OF EMPLOYMENT AGREEMENT

This Employment Agreement (“Agreement”) is made between {{company_name}}, a company organised and existing under the laws of the United Kingdom, with its principal place of business at {{company_address}} (“the Company”), and {{full_name}} (“the Employee”). It starts on {{start_date}}.

## 1. Position and Duties

1.1 The Company employs the Employee as {{job_title}}, on a {{contract_type}} basis.

1.2 The Employee shall perform the duties that belong to the role, and other related tasks as reasonably assigned.

1.3 The Employee agrees to perform all duties faithfully, professionally, and to the best of their abilities.

## 2. Pay

2.1 The Company pays the Employee {{compensation}}, before tax and other deductions the law asks for.

## 3. Employment Status

3.1 This Agreement is subject to satisfactory references and proof of the Employee’s right to work.

3.2 Either party may end this Agreement in writing, with the notice the law asks for.

SIGNATURE:\tFOR THE COMPANY:

FULL NAME:\tDATE:

DATE:\tNAME:`

const field = (id, party, kind, part, x, width, height = 26, y = 20) => ({
  id,
  party,
  kind,
  part,
  x,
  y,
  width,
  height,
})

/** Under the labels at the foot of BODY: two columns, 78 and 406 from the page's edge. */
const FIELDS = [
  field('f-sign', 'candidate', 'signature', 11, 78, 104),
  field('f-company-sign', 'company', 'signature', 11, 406, 104),
  field('f-name', 'candidate', 'text', 12, 78, 160),
  field('f-company-date', 'company', 'date_signed', 12, 406, 115),
  field('f-date', 'candidate', 'date', 13, 78, 124),
  field('f-company-name', 'company', 'full_name', 13, 406, 140),
]

const template = (id, name, department, contract_type, owner, visibility, uses, used, made) => ({
  id,
  name,
  body: BODY,
  fields: FIELDS,
  department,
  contract_type,
  owner_id: owner[0],
  owner_name: owner[1],
  visibility,
  uses,
  last_used_at: used === null ? '' : daysAgo(used),
  created_at: daysAgo(made),
  updated_at: daysAgo(made),
})

const ALICE = ['u-alice', 'Alice Morgan']
const BOB = ['u-bob', 'Bob Okafor']

const contractTemplates = (me) => [
  template('ct-designer', 'Designer Contract', 'Design', 'part_time', ALICE, 'everyone', 14, 2, 90),
  template('ct-dev', 'Developer Contract', 'Engineering', 'full_time', BOB, 'everyone', 22, 5, 120),
  template('ct-manager', 'Senior manager', 'Operations', 'full_time', ALICE, 'everyone', 6, 9, 60),
  template('ct-short', 'Short term contract', 'Marketing', 'part_time', me, 'me', 3, 21, 14),
  template('ct-freelance', 'Freelance agreement', 'Design', 'freelance', me, 'me', 1, 40, 30),
  template('ct-sales', 'Sales Contract', 'Sales', 'full_time', BOB, 'everyone', 0, null, 7),
]

const TYPE_TEXT = { full_time: 'full-time', part_time: 'part-time', freelance: 'freelance' }
const PERIOD = { hourly: 'an hour', monthly: 'a month', annually: 'a year' }

function fill(body, values) {
  return body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (whole, key) => values[key] || whole)
}

/** The states Figma draws, one per candidate in Offer, so each can be seen. */
const STATES = ['draft', 'sent', 'awaiting', 'viewed', 'edited', 'declined', 'failed', 'expired']

/** A signature as the app's Type tab makes it (lib/contracts/signature-image.ts). */
const typed = (name) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${name.length * 12 + 12} 32"><text x="4" y="23" font-family="Inter, system-ui, sans-serif" font-size="21" font-weight="600" fill="#1c1c1c">${name}</text></svg>`)}`

/** Turns a seeded offer (candidate-detail.mjs) into a contract, `n` picking its state. */
function seedContract(offer, { app, company, address, n, people, jobTitle }) {
  const state = offer.status === 'signed' ? 'signed' : STATES[n % STATES.length]
  const details = {
    job_title: jobTitle,
    department: 'Design',
    contract_type: 'full_time',
    start_date: offer.start_date,
    end_date: '',
    pay_type: 'annually',
    amount: '55,000',
    currency: 'GBP',
  }
  const body = fill(BODY, {
    company_name: company,
    company_address: address,
    full_name: app.name,
    start_date: offer.start_date,
    job_title: details.job_title,
    contract_type: TYPE_TEXT[details.contract_type],
    compensation: `${details.currency} ${details.amount} ${PERIOD[details.pay_type]}`,
  })
  const signer = (person, signed) => ({
    id: `s-${person.user_id}`,
    name: person.name,
    email: person.email,
    status: signed ? 'signed' : 'waiting',
    signed_at: signed ? daysAgo(1) : '',
    values: signed ? { 'f-company-sign': typed(person.name) } : {},
  })
  const [, alice, bob] = people
  const sent = !['draft', 'awaiting'].includes(state)
  Object.assign(offer, {
    title: jobTitle,
    body,
    compensation: `GBP ${details.amount} a year`,
    status: { awaiting: 'draft', edited: 'sent' }[state] ?? state,
    document: { source: 'template', template_id: 'ct-designer', body, file: null, fields: FIELDS },
    details,
    signers:
      state === 'awaiting'
        ? [signer(alice, true), signer(bob, false)]
        : state === 'signed'
          ? [signer(alice, true)]
          : [],
    collaborator_ids: [],
    edited: state === 'edited',
    candidate_values:
      state === 'signed'
        ? { 'f-sign': typed(app.name), 'f-name': app.name, 'f-date': daysAgo(1) }
        : {},
    sent_to: sent ? app.email : '',
    sent_at: sent ? daysAgo(2) : '',
    viewed_at: ['viewed', 'signed', 'declined'].includes(state) ? daysAgo(0.1) : '',
    signed_at: state === 'signed' ? daysAgo(1) : '',
    declined_at: state === 'declined' ? daysAgo(1) : '',
    decline_reason: state === 'declined' ? 'Accepted another offer' : '',
    expires_at: !sent
      ? ''
      : state === 'expired'
        ? daysAgo(1)
        : new Date(Date.now() + 5 * DAY).toISOString(),
  })
  if (sent) offer.sent_version = versionOf(offer)
  if (state === 'edited') offer.sent_version.title = `${jobTitle} (draft)`
  return offer
}

const versionOf = ({ title, body, document, details }) =>
  structuredClone({ title, body, document, details })
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** What each undo puts back, by its id. */
const undos = new Map()
/** Uploaded contracts, by file id. */
const files = new Map()

/** Remembers the offer as it is, to go back to; call it before changing anything. */
function keepUndo(offer) {
  const id = randomUUID()
  undos.set(id, { offerId: offer.id, before: structuredClone(offer) })
  return id
}

const escapePdf = (text) =>
  text
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\xff]/g, '?')
    .replace(/[\\()]/g, '\\$&')

/** The words as a plain PDF, A4, with who signed at the foot. */
function contractPdf(body, foot = []) {
  const lines = []
  const add = (text, size, bold) => {
    const room = Math.floor(900 / size)
    let line = ''
    for (const word of text.replaceAll('\t', '          ').split(' ')) {
      if (`${line} ${word}`.length > room) {
        lines.push({ text: line, size, bold })
        line = word
      } else line = line ? `${line} ${word}` : word
    }
    lines.push({ text: line, size, bold }, { text: '', size: 10 })
  }
  for (const part of body.split(/\n{2,}/)) {
    if (part.startsWith('## ')) add(part.slice(3), 12, true)
    else if (part.startsWith('# ')) add(part.slice(2), 16, true)
    else for (const line of part.split('\n')) add(line, 10)
  }
  for (const line of foot) add(line, 10, true)

  const perPage = 48
  const pages = []
  for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage))
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ]
  pages.forEach((page, i) => {
    const stream = page
      .map(
        ({ text, size, bold }, n) =>
          `BT /${bold ? 'F2' : 'F1'} ${size} Tf 56 ${780 - n * 15} Td (${escapePdf(text)}) Tj ET`,
      )
      .join('\n')
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${6 + i * 2} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`,
      `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
    )
  })
  let out = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'))
    out += `${i + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = Buffer.byteLength(out, 'latin1')
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) out += `${String(offset).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

/** The offer as a PDF: the uploaded file as it came, or the words. */
function pdfOf(offer) {
  const upload = files.get(offer.document?.file?.id)
  if (upload) return upload.raw
  const day = (iso) => new Date(iso).toLocaleDateString('en-GB')
  return contractPdf(offer.document?.body ?? offer.body, [
    ...offer.signers
      .filter((s) => s.status === 'signed')
      .map((s) => `Signed by ${s.name} on ${day(s.signed_at)}`),
    ...(offer.signed_at ? [`Signed by ${offer.signed_name} on ${day(offer.signed_at)}`] : []),
  ])
}

const LIVE = ['draft', 'sent', 'viewed', 'failed']
const isEmail = (text) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)

/** A name or an address someone typed, as a signer. */
function signerFrom(text, people) {
  const wanted = text.trim().toLowerCase()
  const person = people.find((p) => [p.email.toLowerCase(), p.name.toLowerCase()].includes(wanted))
  if (!person && !isEmail(wanted)) return null
  return {
    id: `s-${randomUUID().slice(0, 8)}`,
    name: person?.name ?? text.trim(),
    email: person?.email ?? text.trim(),
    status: 'waiting',
    signed_at: '',
    values: {},
  }
}

/**
 * The routes under an offer, and the ones its link opens. `candidateOf` finds
 * who an offer belongs to by its id, for the link, which has nothing else.
 */
function contractRoutes({
  db,
  ok,
  fail,
  withExtras,
  logEvent,
  queueEmail,
  candidateOf,
  moveToHired,
}) {
  const BASE = '/jobs/:id/applications/:appId/offers/:offerId'
  /** Finds the offer, and answers with it and how to undo what was done to it. */
  const onOffer = (change, { undo = true } = {}) =>
    withExtras((x, app, params, body) => {
      const offer = x.offers.find((o) => o.id === params.offerId)
      if (!offer) return fail(404, 'NOT_FOUND', 'offer not found')
      const undoId = undo ? keepUndo(offer) : ''
      const refused = change(offer, { x, app, body, params })
      if (refused) return refused
      return ok({ ...offer, undo_id: undoId })
    })
  const signerOf = (offer, id) => offer.signers.find((s) => s.id === id && s.status === 'waiting')

  /** The offer a link opens, for the candidate or, after `~`, one of the company's signers. */
  function byToken(token) {
    const [offerId, signerId] = token.split('~')
    const found = candidateOf(offerId)
    const offer = found?.x.offers.find((o) => o.id === offerId)
    if (!offer?.document) return null
    const signer = signerId ? offer.signers.find((s) => s.id === signerId) : null
    if (signerId && !signer) return null
    if (
      signer ? offer.status === 'withdrawn' : !['sent', 'viewed', 'signed'].includes(offer.status)
    )
      return null
    return { ...found, offer, signer }
  }
  /** Whose signature the company's fields show: the first to sign (companySigner in lib/contracts/contract.ts). */
  const firstSigned = (offer) =>
    offer.signers
      .filter((s) => s.status === 'signed')
      .sort((a, b) => a.signed_at.localeCompare(b.signed_at))[0]

  const publicOffer = ({ app, offer, signer }) => ({
    title: offer.title,
    body: offer.body,
    compensation: offer.compensation,
    start_date: offer.start_date,
    expires_at: offer.expires_at,
    status: signer ? signer.status : offer.status,
    can_respond: signer ? signer.status === 'waiting' : ['sent', 'viewed'].includes(offer.status),
    candidate_name: app.name,
    company: db.hiringMe.company_name,
    job_title: offer.details?.job_title ?? offer.title,
    consent_text: 'I agree to use electronic records and signatures.',
    has_document: Boolean(offer.signed_at),
    signed_at: signer ? signer.signed_at : offer.signed_at,
    signed_name: signer ? signer.name : (offer.signed_name ?? ''),
    // The candidate reads what they were sent, not what was changed since.
    document: signer ? offer.document : (offer.sent_version?.document ?? offer.document),
    party: signer ? 'company' : 'candidate',
    signer_name: signer?.name ?? app.name,
    names: {
      candidate: app.name,
      company: (signer ?? firstSigned(offer) ?? offer.signers[0])?.name ?? '',
    },
    signed_on: {
      candidate: offer.signed_at,
      company: firstSigned(offer)?.signed_at ?? '',
    },
    values: { ...offer.candidate_values, ...firstSigned(offer)?.values },
  })

  return [
    ['GET', '/hiring/offer-templates', () => ok(db.offerTemplates)],
    [
      'POST',
      '/hiring/offer-templates',
      (_p, _q, body) => {
        const me = db.people.find((p) => p.user_id === db.hiringMe.user_id)
        const made = {
          id: `ct-${randomUUID().slice(0, 8)}`,
          name: String(body.name ?? ''),
          body: String(body.body ?? ''),
          // Not in the API yet: a template made from an uploaded file.
          file: files.get(body.file_id)?.row ?? null,
          fields: body.fields ?? [],
          visibility: body.visibility ?? 'everyone',
          owner_id: me.user_id,
          owner_name: me.name,
          uses: 0,
          last_used_at: now(),
          created_at: now(),
          updated_at: now(),
        }
        db.offerTemplates.unshift(made)
        return ok(made)
      },
    ],
    [
      'DELETE',
      BASE,
      withExtras((x, _app, { offerId }) => {
        const offer = x.offers.find((o) => o.id === offerId)
        if (!offer) return fail(404, 'NOT_FOUND', 'offer not found')
        if (offer.status !== 'draft') return fail(409, 'CONFLICT', 'only a draft can be discarded')
        x.offers = x.offers.filter((o) => o !== offer)
        return ok({})
      }),
    ],
    [
      'PATCH',
      BASE,
      onOffer(
        (offer, { body }) => {
          if (!LIVE.includes(offer.status) && offer.status !== 'expired')
            return fail(409, 'CONFLICT', 'the offer is closed')
          for (const key of [
            'title',
            'body',
            'compensation',
            'start_date',
            'document',
            'details',
            'collaborator_ids',
          ])
            if (body[key] !== undefined) offer[key] = body[key]
          offer.edited = Boolean(offer.sent_version) && !same(offer.sent_version, versionOf(offer))
        },
        { undo: false },
      ),
    ],
    [
      'POST',
      `${BASE}/file`,
      withExtras(async (x, _app, { offerId }, body) => {
        const file = body.form?.get('file')
        if (!file) return fail(422, 'VALIDATION_FAILED', 'no file')
        if (!x.offers.some((o) => o.id === offerId))
          return fail(404, 'NOT_FOUND', 'offer not found')
        const id = randomUUID()
        const isPdf = /\.pdf$/i.test(file.name)
        const row = {
          id,
          filename: file.name,
          content_type: file.type || 'application/pdf',
          size_bytes: file.size,
          url: `/api/v1/mock-contract-files/${id}`,
        }
        files.set(id, {
          row,
          raw: isPdf
            ? Buffer.from(await file.arrayBuffer())
            : // A real server turns the Word file into a PDF; this can't.
              contractPdf(
                `# ${file.name}\n\nThe local mock API can’t turn a Word file into a PDF. The real server has to, and its pages would show here.`,
              ),
        })
        return ok(row)
      }),
    ],
    [
      'GET',
      '/mock-contract-files/:fileId',
      ({ fileId }) => {
        const file = files.get(fileId)
        return file
          ? { status: 200, type: 'application/pdf', raw: file.raw }
          : fail(404, 'NOT_FOUND', 'file not found')
      },
    ],
    [
      'GET',
      `${BASE}/pdf`,
      withExtras((x, _app, { offerId }) => {
        const offer = x.offers.find((o) => o.id === offerId)
        return offer
          ? { status: 200, type: 'application/pdf', raw: pdfOf(offer) }
          : fail(404, 'NOT_FOUND', 'offer not found')
      }),
    ],
    [
      'GET',
      `${BASE}/document`,
      withExtras((x, _app, { id, appId, offerId }) => {
        const offer = x.offers.find((o) => o.id === offerId)
        return offer
          ? ok({
              url: `/api/v1/jobs/${id}/applications/${appId}/offers/${offerId}/pdf`,
              filename: `${offer.title}.pdf`,
              expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
            })
          : fail(404, 'NOT_FOUND', 'offer not found')
      }),
    ],
    [
      'POST',
      `${BASE}/signers`,
      onOffer((offer, { body, x }) => {
        const found = (body.people ?? []).map((text) => signerFrom(String(text), db.people))
        if (found.length === 0 || found.includes(null))
          return fail(422, 'VALIDATION_FAILED', 'Add a teammate’s name or an email address.')
        const added = found.filter((s) => !offer.signers.some((o) => o.email === s.email))
        offer.signers = [...offer.signers, ...added]
        for (const signer of added)
          console.log(`  ${signer.name} signs at /offers/${offer.id}~${signer.id}`)
        logEvent(x, 'signature_requested', { offer_id: offer.id })
        return undefined
      }),
    ],
    [
      'PATCH',
      `${BASE}/signers/:signerId`,
      onOffer((offer, { body, params }) => {
        const signer = signerOf(offer, params.signerId)
        if (!signer) return fail(404, 'NOT_FOUND', 'signer not found')
        if (!isEmail(String(body.email ?? '')))
          return fail(422, 'VALIDATION_FAILED', 'Enter a valid email address')
        const person = db.people.find((p) => p.email === body.email)
        Object.assign(signer, { email: body.email, name: person?.name ?? body.email })
        return undefined
      }),
    ],
    [
      'DELETE',
      `${BASE}/signers/:signerId`,
      onOffer((offer, { params }) => {
        if (!signerOf(offer, params.signerId)) return fail(404, 'NOT_FOUND', 'signer not found')
        offer.signers = offer.signers.filter((s) => s.id !== params.signerId)
        return undefined
      }),
    ],
    [
      'DELETE',
      `${BASE}/signers`,
      onOffer((offer) => {
        offer.signers = offer.signers.filter((s) => s.status === 'signed' && offer.signed_at)
      }),
    ],
    [
      'POST',
      `${BASE}/reminders`,
      onOffer((offer, { body }) => {
        const wanted = body.signer_ids ?? offer.signers.map((s) => s.id)
        for (const s of offer.signers)
          if (s.status === 'waiting' && wanted.includes(s.id)) s.reminded_at = now()
      }),
    ],
    [
      'POST',
      `${BASE}/send`,
      onOffer((offer, { x, app, body }) => {
        if (!LIVE.includes(offer.status) && offer.status !== 'expired')
          return fail(409, 'CONFLICT', 'the offer is closed')
        Object.assign(offer, {
          status: 'sent',
          sent_at: now(),
          sent_to: app.email,
          viewed_at: '',
          edited: false,
          expires_at: new Date(Date.now() + (body.expires_in_days ?? 7) * DAY).toISOString(),
        })
        offer.sent_version = versionOf(offer)
        if (body.email) offer.mail_id = queueEmail(x, app, body.email).id
        logEvent(x, 'offer_sent', { offer_id: offer.id })
        return undefined
      }),
    ],
    [
      'POST',
      `${BASE}/withdraw`,
      onOffer((offer, { body }) => {
        // The API refuses a signed one; here it can be withdrawn, for moving someone back from Hired.
        if (!LIVE.includes(offer.status) && offer.status !== 'signed')
          return fail(409, 'CONFLICT', 'the offer is closed')
        Object.assign(offer, {
          status: 'withdrawn',
          withdrawn_at: now(),
          withdraw_reason: body.reason ?? '',
          withdraw_note: body.note ?? '',
        })
        return undefined
      }),
    ],
    [
      'POST',
      `${BASE}/revert`,
      onOffer((offer) => {
        if (!offer.sent_version) return fail(409, 'CONFLICT', 'it was never sent')
        Object.assign(offer, structuredClone(offer.sent_version), { edited: false })
        return undefined
      }),
    ],
    [
      'POST',
      `${BASE}/undo`,
      withExtras((x, _app, { offerId }, body) => {
        const kept = undos.get(body.undo_id)
        const at = x.offers.findIndex((o) => o.id === offerId)
        if (!kept || kept.offerId !== offerId || at < 0)
          return fail(404, 'NOT_FOUND', 'nothing to undo')
        const mail = x.emails.find((m) => m.id === x.offers[at].mail_id)
        if (mail && kept.before.mail_id !== mail.id) mail.status = 'cancelled'
        undos.delete(body.undo_id)
        x.offers[at] = kept.before
        return ok(kept.before)
      }),
    ],

    // The candidate's link, and a company signer's. No sign-in.
    [
      'GET',
      '/public/offers/:token',
      ({ token }) => {
        const found = byToken(token)
        if (!found) return fail(404, 'NOT_FOUND', 'not found')
        const { offer, signer } = found
        if (!signer && offer.status === 'sent')
          Object.assign(offer, { status: 'viewed', viewed_at: now() })
        return ok(publicOffer(found))
      },
    ],
    [
      'POST',
      '/public/offers/:token/sign',
      ({ token }, _q, body) => {
        const found = byToken(token)
        if (!found || !publicOffer(found).can_respond) return fail(404, 'NOT_FOUND', 'not found')
        if (!body.consent) return fail(422, 'VALIDATION_FAILED', 'Agree to sign electronically.')
        const { offer, signer, app, x } = found
        const values = body.values ?? {}
        if (signer) Object.assign(signer, { status: 'signed', signed_at: now(), values })
        else {
          Object.assign(offer, {
            status: 'signed',
            signed_at: now(),
            signed_name: body.full_name || app.name,
            candidate_values: values,
          })
          moveToHired(app)
          logEvent(x, 'offer_signed', { offer_id: offer.id })
        }
        return ok(publicOffer(found))
      },
    ],
    [
      'POST',
      '/public/offers/:token/decline',
      ({ token }, _q, body) => {
        const found = byToken(token)
        if (!found || !publicOffer(found).can_respond) return fail(404, 'NOT_FOUND', 'not found')
        Object.assign(found.offer, {
          status: 'declined',
          declined_at: now(),
          decline_reason: body.reason ?? '',
          decline_message: body.message ?? '',
        })
        return ok({})
      },
    ],
    [
      'GET',
      '/public/offers/:token/document',
      ({ token }) =>
        byToken(token)
          ? ok({
              url: `/api/v1/public/offers/${encodeURIComponent(token)}/pdf`,
              filename: 'Contract.pdf',
              expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
            })
          : fail(404, 'NOT_FOUND', 'not found'),
    ],
    [
      'GET',
      '/public/offers/:token/pdf',
      ({ token }) => {
        const found = byToken(token)
        return found
          ? { status: 200, type: 'application/pdf', raw: pdfOf(found.offer) }
          : fail(404, 'NOT_FOUND', 'not found')
      },
    ],
  ]
}

export { contractRoutes, contractTemplates, seedContract }
