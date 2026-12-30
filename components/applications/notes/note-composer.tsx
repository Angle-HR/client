'use client'

import { useRef, useState, type ReactElement } from 'react'

import { underOrOver, useAnchor } from '@/components/applications/events/pickers'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating } from '@/components/jobs/floating'
import { Button, Divider, ListItemSelected, TextButton } from '@/components/ui'
import { FileUploadedItem } from '@/components/ui/file-upload'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MAX_BYTES,
  MAX_ATTACHMENTS_PER_MESSAGE,
  attachmentFormat,
  formatFileSize,
} from '@/lib/applications/communications'
import { NOTE_VISIBILITY } from '@/lib/applications/pipeline'

import { NoteField, type Teammate } from './note-field'

import type { Attachment } from '@/lib/applications/communications'
import type { NoteDraft } from '@/lib/applications/note-text'

interface NoteComposerProps {
  /** Adding a note, or changing one of your own. */
  mode: 'add' | 'edit'
  draft: NoteDraft
  /** The server keeps who can see a note, mentions and files (NoteList's `full`). */
  full: boolean
  team: ReadonlyArray<Teammate>
  saving: boolean
  uploading: boolean
  failed: boolean
  onChange: (draft: NoteDraft) => void
  onUpload: (file: File, done: (file: Attachment) => void, fail: () => void) => void
  onDownload: (fileId: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Writes a note (Figma 12472:132565). */
function NoteComposer({
  mode,
  draft,
  full,
  team,
  saving,
  uploading,
  failed,
  onChange,
  onUpload,
  onDownload,
  onSubmit,
  onCancel,
}: NoteComposerProps): ReactElement {
  const input = useRef<HTMLInputElement>(null)
  const { button, anchor, toggle, close } = useAnchor<HTMLButtonElement>()
  const [problem, setProblem] = useState('')
  const visible = NOTE_VISIBILITY.find((item) => item.key === draft.visibility)
  const ready = draft.body.trim() !== '' && !uploading
  const submit = (): void => {
    if (ready && !saving) onSubmit()
  }

  function choose(file: File | undefined): void {
    if (!file) return
    setProblem('')
    if (file.size > ATTACHMENT_MAX_BYTES) {
      setProblem(`${file.name} is over ${formatFileSize(ATTACHMENT_MAX_BYTES)}.`)
    } else if (draft.files.length >= MAX_ATTACHMENTS_PER_MESSAGE) {
      setProblem(`Attach at most ${MAX_ATTACHMENTS_PER_MESSAGE} files to one note.`)
    } else {
      onUpload(
        file,
        (saved) => onChange({ ...draft, files: [...draft.files, saved] }),
        () => setProblem(`${file.name} didn’t upload. Try again.`),
      )
    }
  }

  return (
    <div className="flex flex-col gap-[6px]">
      <div className="flex flex-col gap-[12px]">
        <NoteField
          label={mode === 'add' ? 'Add a note or comment' : 'Edit note'}
          value={draft.body}
          mentions={draft.mentions}
          team={full ? team : []}
          failed={failed}
          autoFocus
          onChange={(body, mentions) => onChange({ ...draft, body, mentions })}
          onSubmit={submit}
        />
        {failed ? (
          <p role="alert" className="flex items-center gap-[4px] text-body-xs text-text-error">
            {mode === 'add' ? 'Couldn’t post your note.' : 'Couldn’t save your note.'}
            <button
              type="button"
              onClick={submit}
              className="cursor-pointer underline underline-offset-2 outline-none focus-visible:outline-1 focus-visible:outline-bg-selection-controls-selected"
            >
              Retry
            </button>
          </p>
        ) : null}
        <div className="flex min-h-[32px] flex-wrap items-center justify-between gap-[10px]">
          {full ? (
            <div className="flex items-center">
              <TextButton
                size="md"
                wrapped
                underline="never"
                disabled={uploading}
                iconLeft={<DashboardIcon name="paper-clip-solid" size={11} />}
                onClick={() => input.current?.click()}
              >
                {uploading ? 'Attaching…' : 'Attach files'}
              </TextButton>
              <div className="flex h-[32px] py-[10px]">
                <Divider orientation="vertical" padded />
              </div>
              <TextButton
                ref={button}
                size="md"
                wrapped
                underline="never"
                className="aria-expanded:bg-bg-transparent-light aria-expanded:text-text-primary"
                iconLeft={<DashboardIcon name="eye-solid" size={11} />}
                iconRight={<DashboardIcon name="chevron-up-down-solid" size={11} />}
                aria-haspopup="listbox"
                aria-expanded={anchor !== null}
                aria-label={`Who can see this note: ${visible?.label}`}
                onClick={toggle}
              >
                {visible?.label}
              </TextButton>
            </div>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-[10px]">
            <Button
              variant="primary"
              accent="default"
              size="sm"
              disabled={saving}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              accent="blue"
              size="sm"
              disabled={!ready}
              loading={saving}
              onClick={submit}
            >
              {mode === 'add' ? 'Post' : 'Save Edit'}
            </Button>
          </div>
        </div>
      </div>
      {problem ? (
        <p role="alert" className="text-body-xs text-text-error">
          {problem}
        </p>
      ) : null}
      <NoteFiles
        files={draft.files}
        onDownload={onDownload}
        onRemove={(id) =>
          onChange({ ...draft, files: draft.files.filter((file) => file.id !== id) })
        }
      />
      {anchor ? (
        <Floating
          anchor={anchor}
          place={(size) => underOrOver(anchor, size)}
          onClose={close}
          inside={[button]}
          returnFocus={() => button.current}
        >
          <FloatingInput width={200} listProps={{ 'aria-label': 'Who can see this note' }}>
            <FloatingInputSection>
              {NOTE_VISIBILITY.map((item) => (
                <ListItemSelected
                  key={item.key}
                  withIcon={false}
                  mainText={item.label}
                  selected={item.key === draft.visibility}
                  onClick={() => {
                    onChange({ ...draft, visibility: item.key })
                    close()
                  }}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
      <input
        ref={input}
        type="file"
        hidden
        accept={ATTACHMENT_ACCEPT}
        onChange={(event) => {
          choose(event.target.files?.[0])
          event.target.value = ''
        }}
      />
    </div>
  )
}

/** A note's files, 36px high (Figma's uploaded file, unwrapped). */
function NoteFiles({
  files,
  onDownload,
  onRemove,
}: {
  files: ReadonlyArray<Attachment>
  onDownload: (fileId: string) => void
  onRemove?: (fileId: string) => void
}): ReactElement | null {
  if (files.length === 0) return null
  return (
    <div
      role="list"
      aria-label="Attachments"
      className="flex flex-wrap items-center gap-[4px] py-[6px]"
    >
      {files.map((file) => (
        <FileUploadedItem
          key={file.id}
          state="completed"
          wrapped
          fileName={file.filename}
          fileType={attachmentFormat(file)}
          onDownload={() => onDownload(file.id)}
          onRemove={onRemove ? () => onRemove(file.id) : undefined}
          removable={Boolean(onRemove)}
        />
      ))}
    </div>
  )
}

export { NoteComposer, NoteFiles }
