'use client'

import { useEffect, useMemo, useState, type ReactElement } from 'react'

import { underOrOver, useAnchor } from '@/components/applications/events/pickers'
import { NoteComposer, NoteFiles } from '@/components/applications/notes/note-composer'
import { NoteDialog } from '@/components/applications/notes/note-dialogs'
import { NoteText, type Teammate } from '@/components/applications/notes/note-field'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import {
  Button,
  Divider,
  IconButton,
  ListItemDefault,
  NotificationBadge,
  TextButton,
  UserChip,
} from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import {
  EMPTY_NOTE,
  draftOf,
  noteBody,
  noteTime,
  type NoteDraft,
  type NoteDrafts,
} from '@/lib/applications/note-text'
import { colourFor } from '@/lib/jobs/api'
import { useApplicationNoteActions } from '@/lib/mutations'
import { useApplicationNotes, useHiringMe, useJobMembers, usePeople } from '@/lib/queries'
import { requests } from '@/lib/requests'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { Note, NoteVisibility } from '@/lib/applications/pipeline'

interface CandidateNotesProps {
  jobId: string
  appId: string
  /** May delete other people's notes (an admin). */
  canModerate: boolean
  /** The note to bring into view and point out, from the Activity log. */
  focusNoteId?: string
  /** What is being written; the panel keeps it, so changing tab loses nothing. */
  drafts: NoteDrafts
  onDrafts: (change: (drafts: NoteDrafts) => NoteDrafts) => void
  onToast: (toast: Omit<JobToastState, 'id'>) => void
  onError: (cause: unknown) => void
}

const ROLE_LABELS: Record<string, string> = {
  hiring_manager: 'Hiring manager',
  recruiter: 'Recruiter',
  interviewer: 'Interviewer',
  viewer: 'Viewer',
}

const SEEN_BY: Record<NoteVisibility, string> = {
  everyone: 'Visible to everyone on this job',
  managers: 'Visible to managers of this job',
  me: 'Visible to only you',
}

/** Edit and Delete on your own note, Delete on someone else's for an admin. */
function NoteMenu({
  onEdit,
  onDelete,
}: {
  onEdit?: () => void
  onDelete: () => void
}): ReactElement {
  const { button, anchor, toggle, close } = useAnchor<HTMLButtonElement>()
  // Focus goes back first, so a dialog the action opens can take it from there.
  function pick(action: () => void): void {
    close()
    button.current?.focus({ preventScroll: true })
    action()
  }
  return (
    <>
      <IconButton
        ref={button}
        variant="tertiary"
        size="sm"
        aria-label="Note options"
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        onClick={toggle}
        icon={<DashboardIcon name="ellipsis-vertical-solid" size={14} />}
      />
      {anchor ? (
        <Floating
          anchor={anchor}
          place={(size) => {
            const { top } = underOrOver(anchor, size)
            return { top, left: Math.max(8, anchor.right - size.width) }
          }}
          onClose={close}
          inside={[button]}
          returnFocus={() => button.current}
        >
          <FloatingInput width={160} listProps={{ 'aria-label': 'Note options' }}>
            <FloatingInputSection>
              {onEdit ? (
                <ListItemDefault
                  mainText="Edit"
                  icon={<DashboardIcon name="pencil-solid" size={14} />}
                  onClick={() => pick(onEdit)}
                />
              ) : null}
              <ListItemDefault
                danger
                mainText="Delete"
                icon={<DashboardIcon name="trash-solid" size={14} />}
                onClick={() => pick(onDelete)}
              />
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

/** The team's notes on a candidate, who never sees them (Figma 12472:145229). */
function CandidateNotes({
  jobId,
  appId,
  canModerate,
  focusNoteId,
  drafts,
  onDrafts,
  onToast,
  onError,
}: CandidateNotesProps): ReactElement {
  const list = useApplicationNotes(jobId, appId)
  const people = usePeople()
  const members = useJobMembers(jobId)
  const me = useHiringMe()
  const { add, edit, remove, restore, upload } = useApplicationNoteActions(jobId, appId)
  const [deleting, setDeleting] = useState<Note | null>(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(tick)
  }, [])

  const notes = list.data?.notes ?? []
  const full = list.data?.full ?? false

  // Figma 12876:297705: "Notes tab, note highlighted". Its hover fill, for two seconds.
  const [lit, setLit] = useState(focusNoteId)
  const loaded = list.isSuccess
  useEffect(() => {
    if (!focusNoteId || !loaded) return
    document
      .getElementById(`note-${focusNoteId}`)
      ?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
    const fade = window.setTimeout(() => setLit(undefined), 2000)
    return () => window.clearTimeout(fade)
  }, [focusNoteId, loaded])

  // Seen once shown. The dots stay until the notes load again, so they can be noticed.
  const unseen = full && notes.some((note) => note.unread)
  useEffect(() => {
    if (unseen) void requests.readApplicationNotes(jobId, appId).catch(() => {})
  }, [unseen, jobId, appId])

  const team = useMemo<Teammate[]>(
    () =>
      (people.data ?? []).flatMap((person) => {
        // There's no one to tell about your own note.
        if (!person.id || person.id === me.data?.user_id) return []
        const role = members.data?.find((member) => member.user_id === person.id)?.role
        return [{ ...person, id: person.id, role: ROLE_LABELS[role ?? ''] ?? person.team }]
      }),
    [people.data, members.data, me.data],
  )
  const personOf = (id: string): Pick<Teammate, 'name' | 'colour' | 'avatarUrl'> =>
    people.data?.find((person) => person.id === id) ?? {
      name: 'A teammate',
      colour: colourFor(id || 'teammate'),
    }

  const setFresh = (fresh: NoteDraft | null): void => onDrafts((all) => ({ ...all, fresh }))
  const write = (): void => {
    add.reset()
    setFresh(drafts.fresh ?? EMPTY_NOTE)
  }
  const download = (fileId: string): void =>
    void requests
      .getNoteFileLink(jobId, appId, fileId)
      .then((link) => {
        if (link.url) window.open(link.url, '_blank', 'noopener')
      })
      .catch(onError)

  function post(): void {
    const written = drafts.fresh
    if (!written) return
    add.mutate(noteBody(written, full), {
      onSuccess: (note) => {
        setFresh(null)
        // Not in Figma: every change to a candidate can be undone (the user's
        // call, 30 Dec). The words go back in the field, unless another note
        // has been started.
        onToast({
          kind: 'undoable',
          message: 'Note added',
          onUndo: () =>
            void remove
              .mutateAsync(note.id)
              .then(() => onDrafts((all) => (all.fresh ? all : { ...all, fresh: written })))
              .catch(onError),
        })
      },
    })
  }

  function save(): void {
    const editing = drafts.edit
    if (!editing) return
    const { noteId, was } = editing
    edit.mutate(
      { noteId, note: noteBody(editing, full) },
      {
        onSuccess: () => {
          onDrafts((all) => ({ ...all, edit: null }))
          onToast({
            kind: 'undoable',
            message: 'Edit saved',
            onUndo: () => edit.mutate({ noteId, note: noteBody(was, full) }, { onError }),
          })
        },
      },
    )
  }

  function confirmDelete(note: Note): void {
    remove.mutate(note.id, {
      onSuccess: () => {
        setDeleting(null)
        onDrafts((all) => (all.edit?.noteId === note.id ? { ...all, edit: null } : all))
        onToast({
          kind: 'undoable',
          message: 'Note deleted',
          onUndo: full ? () => restore.mutate(note.id, { onError }) : undefined,
        })
      },
      onError: (cause) => {
        setDeleting(null)
        onError(cause)
      },
    })
  }

  if (list.isError)
    return (
      <p role="alert" className="px-[12px] text-body-s text-text-secondary">
        We couldn&apos;t load the notes.
      </p>
    )
  if (!list.data) return <p className="px-[12px] text-body-s text-text-secondary">Loading…</p>

  const composer = {
    full,
    team,
    uploading: upload.isPending,
    onUpload: (
      file: File,
      done: (saved: Awaited<ReturnType<typeof requests.uploadNoteFile>>) => void,
      fail: () => void,
    ) => upload.mutate(file, { onSuccess: done, onError: fail }),
    onDownload: download,
  }

  if (notes.length === 0 && !drafts.fresh)
    return (
      // Figma 12472:132872: 152px under the tabs, which is 134 under this.
      <div className="flex flex-col items-center gap-[12px] pt-[134px] pb-[40px]">
        <span className="inline-flex size-[24px] items-center justify-center text-text-secondary">
          <DashboardIcon name="chat-bubble-oval-left-solid" size={24} />
        </span>
        <div className="flex flex-col items-center gap-[10px] p-[10px] text-center text-text-secondary">
          <p className="text-body-s leading-19_5 font-medium">Add a note or comment</p>
          <p className="text-body-xs leading-19_2">
            Notes are for your team. The candidate never sees them.
          </p>
        </div>
        <Button variant="secondary" accent="blue" size="sm" onClick={write}>
          Write a note
        </Button>
      </div>
    )

  // Figma: what is new sits above "Recent"; at least the newest does. Its fill
  // there is the hover state (the user's call, 27 Dec), so at rest none has one.
  const lead = notes.findIndex((note) => !note.unread)
  const newest = Math.max(1, lead === -1 ? notes.length : lead)

  return (
    // Figma centres a 706px column here. The user's call, 22 Dec: it fills the
    // panel's own column instead (898px at most, see CandidatePanel), so the
    // notes start under the tabs' labels.
    <div className="flex w-full flex-col gap-[12px] pb-[40px]">
      {drafts.fresh ? (
        <div className="px-[12px] py-[14px]">
          <NoteComposer
            {...composer}
            mode="add"
            draft={drafts.fresh}
            saving={add.isPending}
            failed={add.isError}
            onChange={setFresh}
            onSubmit={post}
            onCancel={() => setFresh(null)}
          />
        </div>
      ) : null}
      {notes.length > 0 ? (
        <>
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-[4px] p-[12px]">
              <span className="text-body-m font-semibold text-trim-cap text-text-input-focus">
                All
              </span>
              <span className="text-body-xs font-medium text-trim-cap text-text-tertiary">
                {notes.length}
              </span>
            </h3>
            {drafts.fresh ? null : (
              <TextButton
                size="sm"
                wrapped
                underline="never"
                iconLeft={<DashboardIcon name="plus-solid" size={10} />}
                onClick={write}
              >
                Add a note
              </TextButton>
            )}
          </div>
          <ul role="list" className="flex flex-col gap-[8px]">
            {notes.map((note, index) => {
              const author = personOf(note.authorId)
              const editing = drafts.edit?.noteId === note.id ? drafts.edit : null
              const changed = note.updatedAt !== '' && note.updatedAt !== note.createdAt
              const canDelete = note.mine || (canModerate && full)
              return (
                <li key={note.id} className="flex flex-col gap-[8px]">
                  {index === newest ? (
                    <div className="flex items-center gap-[20px] px-[12px] py-[6px]">
                      <span className="min-w-0 flex-1">
                        <Divider />
                      </span>
                      <span className="font-mono text-caption-s font-medium text-trim-cap text-text-secondary">
                        Recent
                      </span>
                      <span className="min-w-0 flex-1">
                        <Divider />
                      </span>
                    </div>
                  ) : index > newest ? (
                    <div className="px-[12px] py-[6px]">
                      <Divider width="hairline" />
                    </div>
                  ) : null}
                  <article
                    id={`note-${note.id}`}
                    aria-label={`Note by ${author.name}`}
                    className={`${lit === note.id ? 'bg-bg-transparent-lighter ' : ''}flex flex-col gap-[10px] rounded-sm-8 px-[12px] py-[14px] transition-colors duration-50 ease-figma-out ${
                      // The fill stays while its ⋮ menu is open.
                      editing
                        ? ''
                        : 'hover:bg-bg-transparent-lighter hover:ease-figma-in has-aria-expanded:bg-bg-transparent-lighter'
                    }`}
                  >
                    <div className="flex h-[24px] items-center justify-between gap-[8px]">
                      <UserChip
                        name={author.name}
                        subText={[
                          noteTime(note.createdAt, now),
                          changed ? 'Edited' : '',
                          full ? SEEN_BY[note.visibility] : '',
                        ]
                          .filter(Boolean)
                          .join(' ⋅ ')}
                        avatar={
                          <span className="relative inline-flex">
                            <PersonAvatar person={author} size={24} circular />
                            {note.unread ? (
                              <>
                                <NotificationBadge className="absolute top-0 right-0" />
                                <span className="sr-only">New note:</span>
                              </>
                            ) : null}
                          </span>
                        }
                      />
                      {canDelete && !editing ? (
                        <NoteMenu
                          onEdit={
                            note.mine
                              ? () => {
                                  edit.reset()
                                  const was = draftOf(note)
                                  onDrafts((all) => ({
                                    ...all,
                                    edit: { ...was, noteId: note.id, was },
                                  }))
                                }
                              : undefined
                          }
                          onDelete={() => setDeleting(note)}
                        />
                      ) : null}
                    </div>
                    {editing ? (
                      <NoteComposer
                        {...composer}
                        mode="edit"
                        draft={editing}
                        saving={edit.isPending}
                        failed={edit.isError}
                        onChange={(next) =>
                          onDrafts((all) => ({
                            ...all,
                            edit: { ...next, noteId: editing.noteId, was: editing.was },
                          }))
                        }
                        onSubmit={save}
                        onCancel={() => onDrafts((all) => ({ ...all, edit: null }))}
                      />
                    ) : (
                      <>
                        <p className="px-[3px] py-[8px] text-body-s leading-19_5 wrap-anywhere whitespace-pre-wrap text-trim-cap-lines text-text-input-focus">
                          <NoteText body={note.body} mentions={note.mentions} />
                        </p>
                        <NoteFiles files={note.attachments} onDownload={download} />
                      </>
                    )}
                  </article>
                </li>
              )
            })}
          </ul>
        </>
      ) : null}
      {deleting ? (
        <NoteDialog
          title="Delete note?"
          // Figma's words, though Undo in the toast does bring it back.
          text={
            deleting.mine
              ? 'It’ll be removed for everyone on this job. You can’t undo this.'
              : `${personOf(deleting.authorId).name.split(/\s+/)[0]} will be notified and it’ll be removed for everyone on this job. You can’t undo this.`
          }
          confirm="Delete"
          pending={remove.isPending}
          onConfirm={() => confirmDelete(deleting)}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </div>
  )
}

export { CandidateNotes }
export type { CandidateNotesProps }
