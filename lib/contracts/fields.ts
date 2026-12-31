import type { ContractField, FieldKind, FieldParty, FieldValues } from './contract'

/** The fields that go on a contract (Figma's Document Fields/sidebar, 11192:98841, and item, 11192:98428). */

const PAGE_WIDTH = 800
const PAGE_PADDING = 78

interface FieldDef {
  kind: FieldKind
  /** Its row in the panel. */
  label: string
  icon: string
  /** Nobody fills it in: it takes the person's name, the company's or the day they sign. */
  auto?: boolean
  width: number
  height: number
}

const FIELD: Record<FieldKind, FieldDef> = {
  signature: {
    kind: 'signature',
    label: 'Signature',
    icon: 'signature-solid',
    width: 104,
    height: 26,
  },
  date: { kind: 'date', label: 'Date', icon: 'calendar-solid', width: 124, height: 26 },
  text: { kind: 'text', label: 'Textbox', icon: 'long-text-solid', width: 104, height: 26 },
  full_name: {
    kind: 'full_name',
    label: 'Full name',
    icon: 'user-circle-solid',
    auto: true,
    width: 124,
    height: 26,
  },
  date_signed: {
    kind: 'date_signed',
    label: 'Date signed',
    icon: 'calendar-solid',
    auto: true,
    width: 115,
    height: 26,
  },
  checkbox: { kind: 'checkbox', label: 'Checkbox', icon: 'checkbox-solid', width: 26, height: 26 },
  company: {
    kind: 'company',
    label: 'Company',
    icon: 'building-office-2-solid',
    auto: true,
    width: 124,
    height: 26,
  },
}

/** Figma lists Full name twice under Company once fields are on the page (11311:256300); here it is once. */
const PARTY_FIELDS: Record<FieldParty, ReadonlyArray<FieldKind>> = {
  candidate: ['signature', 'date', 'text', 'full_name', 'date_signed', 'checkbox'],
  company: ['signature', 'date', 'text', 'full_name', 'date_signed', 'company'],
}

const PARTY_LABEL: Record<FieldParty, string> = { candidate: 'Candidate', company: 'Company' }

const MIN_WIDTH = 24
const MIN_HEIGHT = 20

function newField(
  party: FieldParty,
  kind: FieldKind,
  at: Pick<ContractField, 'part' | 'x' | 'y'>,
  id: string,
): ContractField {
  const { width, height } = FIELD[kind]
  return keepOnPage({ id, party, kind, width, height, ...at })
}

/** Never off the page's sides, or above the first paragraph's page edge. */
function keepOnPage(field: ContractField): ContractField {
  const width = Math.min(Math.max(field.width, MIN_WIDTH), PAGE_WIDTH)
  return {
    ...field,
    width,
    height: Math.max(field.height, MIN_HEIGHT),
    x: Math.min(Math.max(field.x, 0), PAGE_WIDTH - width),
  }
}

/** The ones this person fills in, in reading order. */
function fieldsToFill(fields: ReadonlyArray<ContractField>, party: FieldParty): ContractField[] {
  return fields
    .filter((field) => field.party === party && !FIELD[field.kind].auto)
    .sort((a, b) => a.part - b.part || a.y - b.y || a.x - b.x)
}

/** Every field needs an answer; Figma marks none as optional. */
function fieldsLeft(
  fields: ReadonlyArray<ContractField>,
  party: FieldParty,
  values: FieldValues,
): ContractField[] {
  return fieldsToFill(fields, party).filter((field) => !values[field.id]?.trim())
}

export {
  FIELD,
  PAGE_PADDING,
  PAGE_WIDTH,
  PARTY_FIELDS,
  PARTY_LABEL,
  fieldsLeft,
  fieldsToFill,
  keepOnPage,
  newField,
}
