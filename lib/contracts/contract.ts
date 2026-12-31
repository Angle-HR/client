/**
 * An offer's contract (Figma: Moved to Offer, Managing signatures and Contract
 * User View, 11311:254710): the document the candidate signs, the fields put on
 * it, who signs for the company, and the offer's terms.
 *
 * Not in the API yet, beyond the offer itself (title, body, start date, pay,
 * send, withdraw, sign with a typed name): only the local mock API keeps the
 * rest (scripts/mock-api/contracts.mjs).
 */

type FieldParty = 'candidate' | 'company'

type FieldKind =
  | 'signature'
  | 'date'
  | 'text'
  | 'full_name'
  | 'date_signed'
  | 'checkbox'
  | 'company'

/**
 * A field on the document. It hangs from a part of it (a paragraph of a
 * template, a page of an uploaded file), so it moves with the text above it.
 */
interface ContractField {
  id: string
  party: FieldParty
  kind: FieldKind
  /** The paragraph or page it hangs from, by position. */
  part: number
  /** From the part's top left, on a page 800 wide. */
  x: number
  y: number
  width: number
  height: number
}

interface ContractFile {
  id: string
  filename: string
  contentType: string
  sizeBytes: number
  /** The PDF to show. A Word file is turned into one by the server. */
  url: string
}

interface ContractDocument {
  source: 'template' | 'upload'
  templateId: string
  /** The words, for one made from a template: `# ` and `## ` start headings, blank lines part paragraphs. */
  body: string
  file: ContractFile | null
  fields: ContractField[]
}

type ContractType = 'full_time' | 'part_time' | 'freelance'
type PayType = 'hourly' | 'monthly' | 'annually'

interface OfferDetails {
  jobTitle: string
  department: string
  contractType: ContractType
  startDate: string
  endDate: string
  payType: PayType
  amount: string
  currency: string
}

interface ContractSigner {
  id: string
  name: string
  email: string
  status: 'waiting' | 'signed'
  signedAt: string
  values: FieldValues
}

/** What was put in each field, by field id: text, a date, `true`, or a signature as an image's data URL. */
type FieldValues = Readonly<Record<string, string>>

interface Contract {
  id: string
  name: string
  /** draft | sent | viewed | signed | declined | expired | withdrawn | failed */
  status: string
  /** Set up: it has a template or a file. */
  document: ContractDocument | null
  details: OfferDetails
  signers: ContractSigner[]
  collaboratorIds: string[]
  /** Changed since the candidate was sent it. */
  edited: boolean
  candidateValues: FieldValues
  sentTo: string
  sentAt: string
  viewedAt: string
  signedAt: string
  declinedAt: string
  withdrawnAt: string
  expiresAt: string
  /** What the last change can be undone with. */
  undoId: string
}

/** Which contract: its candidate and job, and its own id. */
interface ContractRef {
  jobId: string
  appId: string
  id: string
}

/** What can be changed on one. */
interface ContractBody {
  title?: string
  /** The words alone, which is all the API keeps today. */
  body?: string
  compensation?: string
  start_date?: string
  document?: ApiContractDocument | null
  details?: ApiOfferDetails
  collaborator_ids?: ReadonlyArray<string>
}

interface ApiContractDocument {
  source?: string
  template_id?: string
  body?: string
  file?: {
    id?: string
    filename?: string
    content_type?: string
    size_bytes?: number
    url?: string
  } | null
  fields?: ContractField[]
}

interface ApiOfferDetails {
  job_title?: string
  department?: string
  contract_type?: string
  start_date?: string
  end_date?: string
  pay_type?: string
  amount?: string
  currency?: string
}

interface ApiContract {
  id?: string
  title?: string
  body?: string
  status?: string
  start_date?: string
  sent_at?: string
  viewed_at?: string
  signed_at?: string
  declined_at?: string
  withdrawn_at?: string
  expires_at?: string
  document?: ApiContractDocument | null
  details?: ApiOfferDetails
  signers?: Array<{
    id?: string
    name?: string
    email?: string
    status?: string
    signed_at?: string
    values?: Record<string, string>
  }>
  collaborator_ids?: string[]
  edited?: boolean
  candidate_values?: Record<string, string>
  sent_to?: string
  undo_id?: string
}

const CONTRACT_TYPES: ReadonlyArray<{ value: ContractType; label: string }> = [
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'freelance', label: 'Freelance/Contract' },
]

const PAY_TYPES: ReadonlyArray<{ value: PayType; label: string }> = [
  { value: 'hourly', label: 'Hourly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'annually', label: 'Annually' },
]

const PAY_PERIOD: Record<PayType, string> = {
  hourly: 'an hour',
  monthly: 'a month',
  annually: 'a year',
}

const known = <T extends string>(
  options: ReadonlyArray<{ value: T }>,
  value: string | undefined,
  or: T,
): T => options.find((option) => option.value === value)?.value ?? or

function toContractFile(row: NonNullable<ApiContractDocument['file']>): ContractFile {
  return {
    id: row.id ?? '',
    filename: row.filename ?? '',
    contentType: row.content_type ?? '',
    sizeBytes: row.size_bytes ?? 0,
    url: row.url ?? '',
  }
}

function toContractDocument(row: ApiContractDocument | null | undefined): ContractDocument | null {
  if (!row) return null
  const { file } = row
  return {
    source: row.source === 'upload' ? 'upload' : 'template',
    templateId: row.template_id ?? '',
    body: row.body ?? '',
    file: file ? toContractFile(file) : null,
    fields: row.fields ?? [],
  }
}

function toOfferDetails(row: ApiOfferDetails | undefined): OfferDetails {
  return {
    jobTitle: row?.job_title ?? '',
    department: row?.department ?? '',
    contractType: known(CONTRACT_TYPES, row?.contract_type, 'full_time'),
    startDate: row?.start_date ?? '',
    endDate: row?.end_date ?? '',
    payType: known(PAY_TYPES, row?.pay_type, 'annually'),
    amount: row?.amount ?? '',
    currency: row?.currency ?? '',
  }
}

function toContract(row: ApiContract): Contract {
  return {
    id: row.id ?? '',
    name: row.title ?? '',
    status: row.status ?? 'draft',
    // An offer from before contracts has only its words, which read as a document.
    document:
      row.document === undefined && row.body
        ? { source: 'template', templateId: '', body: row.body, file: null, fields: [] }
        : toContractDocument(row.document),
    details: toOfferDetails(row.details ?? { start_date: row.start_date }),
    signers: (row.signers ?? []).map((signer) => ({
      id: signer.id ?? '',
      name: signer.name ?? '',
      email: signer.email ?? '',
      status: signer.status === 'signed' ? 'signed' : 'waiting',
      signedAt: signer.signed_at ?? '',
      values: signer.values ?? {},
    })),
    collaboratorIds: row.collaborator_ids ?? [],
    edited: row.edited ?? false,
    candidateValues: row.candidate_values ?? {},
    sentTo: row.sent_to ?? '',
    sentAt: row.sent_at ?? '',
    viewedAt: row.viewed_at ?? '',
    signedAt: row.signed_at ?? '',
    declinedAt: row.declined_at ?? '',
    withdrawnAt: row.withdrawn_at ?? '',
    expiresAt: row.expires_at ?? '',
    undoId: row.undo_id ?? '',
  }
}

function fromContractDocument(document: ContractDocument): ApiContractDocument {
  const { file } = document
  return {
    source: document.source,
    template_id: document.templateId,
    body: document.body,
    file: file && {
      id: file.id,
      filename: file.filename,
      content_type: file.contentType,
      size_bytes: file.sizeBytes,
      url: file.url,
    },
    fields: document.fields,
  }
}

function fromOfferDetails(details: OfferDetails): ApiOfferDetails {
  return {
    job_title: details.jobTitle,
    department: details.department,
    contract_type: details.contractType,
    start_date: details.startDate,
    end_date: details.endDate,
    pay_type: details.payType,
    amount: details.amount,
    currency: details.currency,
  }
}

/** The pay in one line, as the offer keeps it: `GBP 39,000 a year`. */
function payText({ amount, currency, payType }: OfferDetails): string {
  return amount ? `${currency} ${amount} ${PAY_PERIOD[payType]}`.trim() : ''
}

type ContractPart = { kind: 'title' | 'heading' | 'text'; text: string }

/** The words as the document's paragraphs. */
function contractParts(body: string): ContractPart[] {
  return body
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .filter((part) => part.trim() !== '')
    .map((part) =>
      part.startsWith('## ')
        ? { kind: 'heading', text: part.slice(3) }
        : part.startsWith('# ')
          ? { kind: 'title', text: part.slice(2) }
          : { kind: 'text', text: part },
    )
}

const PART_MARK = { title: '# ', heading: '## ', text: '' } as const

function contractBody(parts: ReadonlyArray<ContractPart>): string {
  return parts.map((part) => PART_MARK[part.kind] + part.text).join('\n\n')
}

/** Its live offer: the one being written, or the last one sent. */
function currentContract(contracts: ReadonlyArray<Contract>): Contract | null {
  const over = ['declined', 'expired', 'withdrawn']
  return contracts.find((contract) => !over.includes(contract.status)) ?? contracts[0] ?? null
}

/**
 * Whose signature, name and date the company's fields show: the first to sign,
 * so they are always one person's. Before that, the first who was asked.
 */
function companySigner({ signers }: Contract): ContractSigner | undefined {
  const signed = signers.filter((signer) => signer.status === 'signed')
  return signed.sort((a, b) => a.signedAt.localeCompare(b.signedAt))[0] ?? signers[0]
}

export {
  CONTRACT_TYPES,
  PAY_TYPES,
  companySigner,
  contractBody,
  contractParts,
  currentContract,
  fromContractDocument,
  fromOfferDetails,
  payText,
  toContract,
  toContractDocument,
  toContractFile,
}
export type {
  ApiContract,
  ApiContractDocument,
  ApiOfferDetails,
  Contract,
  ContractBody,
  ContractDocument,
  ContractField,
  ContractFile,
  ContractPart,
  ContractRef,
  ContractSigner,
  ContractType,
  FieldKind,
  FieldParty,
  FieldValues,
  OfferDetails,
  PayType,
}
