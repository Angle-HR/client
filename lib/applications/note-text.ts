/**
 * The text of a note and the people it mentions. A mention is written "@Alice"
 * in the text; who that is goes with the note (Figma 12472:132565).
 */
import type { Attachment } from './communications'
import type { Mention, Note, NoteBody, NoteVisibility } from './pipeline'

/** A note being written, or edited. */
interface NoteDraft {
  body: string
  visibility: NoteVisibility
  /** Everyone picked while writing; `keptMentions` drops the ones deleted since. */
  mentions: Mention[]
  files: Attachment[]
}

/** What is being written on a candidate's Notes tab: a new note, and one being edited. */
interface NoteDrafts {
  fresh: NoteDraft | null
  edit: (NoteDraft & { noteId: string; was: NoteDraft }) | null
}

const NO_DRAFTS: NoteDrafts = { fresh: null, edit: null }
const EMPTY_NOTE: NoteDraft = { body: '', visibility: 'everyone', mentions: [], files: [] }

interface TextPart {
  text: string
  mention?: Mention
}

const WORD = /[\p{L}\p{N}_]/u

/** The text cut at its mentions. A longer name wins ("@Alice Morgan" over "@Alice"). */
function mentionParts(text: string, mentions: ReadonlyArray<Mention>): TextPart[] {
  const known = mentions.filter((item) => item.name).sort((a, b) => b.name.length - a.name.length)
  const parts: TextPart[] = []
  let plain = ''
  let at = 0
  while (at < text.length) {
    // An "@" inside a word is an email address, not a mention.
    const starts = text[at] === '@' && (at === 0 || !WORD.test(text[at - 1]!))
    const mention = starts
      ? known.find((item) => {
          const after = text[at + 1 + item.name.length]
          return text.startsWith(item.name, at + 1) && (after === undefined || !WORD.test(after))
        })
      : undefined
    if (mention) {
      if (plain) parts.push({ text: plain })
      plain = ''
      parts.push({ text: `@${mention.name}`, mention })
      at += mention.name.length + 1
    } else {
      plain += text[at]
      at += 1
    }
  }
  if (plain) parts.push({ text: plain })
  return parts
}

/** The mentions still in the text, each person once. */
function keptMentions(text: string, mentions: ReadonlyArray<Mention>): Mention[] {
  const kept = new Map<string, Mention>()
  for (const part of mentionParts(text, mentions))
    if (part.mention) kept.set(part.mention.userId, part.mention)
  return [...kept.values()]
}

/** What is typed after an "@" just before the caret, or null. */
function mentionQuery(text: string, caret: number): { from: number; query: string } | null {
  const match = /(?:^|[^\p{L}\p{N}_])@([^\s@]*)$/u.exec(text.slice(0, caret))
  if (!match) return null
  const query = match[1] ?? ''
  return { from: caret - query.length - 1, query }
}

/** What follows the @: the first name, or the whole name where two people share it. */
function mentionName(name: string, everyone: ReadonlyArray<string>): string {
  const first = (full: string) => full.trim().split(/\s+/)[0] ?? ''
  const shared = everyone.filter((other) => first(other) === first(name)).length > 1
  return shared ? name.trim() : first(name)
}

function draftOf(note: Note): NoteDraft {
  return {
    body: note.body,
    visibility: note.visibility,
    mentions: note.mentions,
    files: note.attachments,
  }
}

function noteBody(draft: NoteDraft, full: boolean): NoteBody {
  const body = draft.body.trim()
  return {
    body,
    visibility: draft.visibility,
    mentions: keptMentions(body, draft.mentions),
    attachmentIds: draft.files.map((file) => file.id),
    full,
  }
}

/** Whether leaving now would lose something. */
function hasUnsaved({ fresh, edit }: NoteDrafts): boolean {
  if (fresh && (fresh.body.trim() || fresh.files.length > 0)) return true
  if (!edit) return false
  const ids = (draft: NoteDraft) => draft.files.map((file) => file.id).join()
  return (
    edit.body.trim() !== edit.was.body.trim() ||
    edit.visibility !== edit.was.visibility ||
    ids(edit) !== ids(edit.was)
  )
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** "Less than 1 minute ago", "5 minutes ago", "3 hours ago", then "9 Dec. 2026". */
function noteTime(createdAt: string, now: Date): string {
  const at = new Date(createdAt)
  if (Number.isNaN(at.getTime())) return ''
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000)
  if (minutes < 1) return 'Less than 1 minute ago'
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const [day, month, year] = DAY.format(at).split(' ')
  // May needs no full stop: it isn't shortened.
  return `${day} ${month}${month === 'May' ? '' : '.'} ${year}`
}

export {
  EMPTY_NOTE,
  NO_DRAFTS,
  draftOf,
  hasUnsaved,
  keptMentions,
  mentionName,
  mentionParts,
  mentionQuery,
  noteBody,
  noteTime,
}
export type { NoteDraft, NoteDrafts, TextPart }
