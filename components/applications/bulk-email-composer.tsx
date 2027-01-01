'use client'

import { useEffect, useRef, useState, type ReactElement } from 'react'

import {
  ComposerWindow,
  filledEmail,
  groupVariables,
  useSharedVariables,
} from '@/components/applications/email-composer'
import { sendTimeLabel } from '@/lib/applications/send-later'
import { useSendBulkEmail } from '@/lib/mutations'

import type { KeptDraft } from '@/components/applications/email-composer'
import type { JobToastState } from '@/components/jobs/job-toast'

/** A candidate it goes to. `jobId` and `jobTitle` where they are in different jobs. */
interface BulkRecipient {
  id: string
  name: string
  email: string
  jobId?: string
  jobTitle?: string
}

/** A deleted group email, with the files picked for it. */
interface KeptBulkEmail extends KeptDraft {
  files: ReadonlyArray<{ id: string; file: File }>
}

/** A group email that was scheduled, so Undo can stop it and open it again. */
interface ScheduledBulkEmail {
  /** When it goes ("Thu 31 Dec at 09:00"). */
  time: string
  emails: ReadonlyArray<{ appId: string; jobId?: string; messageId: string }>
  kept: KeptBulkEmail
}

interface BulkEmailComposerProps<Recipient extends BulkRecipient> {
  jobId: string
  recipients: ReadonlyArray<Recipient>
  /** The ✕ on a name: they are left out, and unticked. */
  onRemove: (row: Recipient) => void
  /** The bin. Told what was written, so Undo can bring it back as `kept`. */
  onDiscard: (kept: KeptBulkEmail | null) => void
  kept?: KeptBulkEmail
  /** Every email went, or will at the time picked: then it is told what was scheduled. */
  onSent: (scheduled?: ScheduledBulkEmail) => void
  /** Some didn't go: only these are left to send to. */
  onPartlySent: (left: ReadonlyArray<Recipient>) => void
  onToast: (toast: Omit<JobToastState, 'id'>) => void
}

/**
 * Writes one message to every ticked candidate, in Figma's Email compose
 * window as it looks popped out (10670:731627, 544px). Figma has no group
 * email, so where it sits is not in Figma (the user's call, 22 Dec): the
 * bottom right corner of the page, over the list, which stays usable.
 *
 * Each candidate gets an email of their own with their name filled in, so
 * nobody sees who else it went to. The API has no group email yet, so they
 * are sent one request each; if some fail, the window stays with only those
 * left, so nobody is sent it twice. Interview variables differ per person and
 * aren't loaded here, so they ask for a value.
 */
function BulkEmailComposer<Recipient extends BulkRecipient>({
  jobId,
  recipients,
  onRemove,
  onDiscard,
  kept,
  onSent,
  onPartlySent,
  onToast,
}: BulkEmailComposerProps<Recipient>): ReactElement {
  const dock = useRef<HTMLDivElement>(null)
  const shared = useSharedVariables(jobId)
  const send = useSendBulkEmail(jobId)
  // Kept here until it's sent: a file is uploaded to each candidate's application.
  const [files, setFiles] = useState<ReadonlyArray<{ id: string; file: File }>>(kept?.files ?? [])
  const [minimised, setMinimised] = useState(false)
  const nextFile = useRef(Math.max(0, ...files.map(({ id }) => Number(id))))

  // It opens away from the button that opened it, so focus goes along.
  useEffect(() => {
    dock.current?.querySelector<HTMLElement>('input[aria-label="Subject"]')?.focus()
  }, [])

  const { own, common, labels } = groupVariables(shared, recipients)

  return (
    // Inside the page's card, never over the sidebar: 544px, or the card's
    // width less 10.5px a side when it's narrower. The space round the window is
    // inside the scroller, so its shadow isn't cut off, and clicks there reach
    // the list. Minimised, it rests on the card's bottom line (the user's
    // calls, 30 Dec): its bottom corners are square for that, and its own
    // bottom hairline is cut, so the two don't make a thicker one.
    <div
      ref={dock}
      className={`pointer-events-none absolute right-0 bottom-0 z-40 max-h-full w-[565px] max-w-full px-[10.5px] pt-[16px] *:pointer-events-auto ${minimised ? 'overflow-hidden *:-mb-[0.5px]' : 'overflow-y-auto pb-[10.5px]'}`}
    >
      <ComposerWindow
        jobId={jobId}
        recipients={recipients.map((row) => row.name || row.email)}
        onRemoveRecipient={(index) => onRemove(recipients[index]!)}
        data={recipients.length > 1 ? labels : own[0]!}
        subjectData={common}
        checks={own}
        surface="card"
        poppedOut
        onMinimise={setMinimised}
        files={{
          attached: files.map(({ id, file }) => ({
            id,
            filename: file.name,
            contentType: file.type,
            file,
          })),
          uploading: false,
          onAdd: (file) => {
            nextFile.current += 1
            const id = String(nextFile.current)
            setFiles((current) => [...current, { id, file }])
          },
          onRemove: (id) => setFiles((current) => current.filter((item) => item.id !== id)),
        }}
        sending={send.isPending}
        kept={kept}
        onDiscard={(draft) => onDiscard(draft && { ...draft, files })}
        onToast={onToast}
        onSend={(draft, fail, written) =>
          send.mutate(
            {
              emails: recipients.map((row, index) => ({
                appId: row.id,
                jobId: row.jobId,
                body: {
                  ...filledEmail(draft, own[index]!),
                  schedule_at: draft.sendAt?.at,
                  signature_html: draft.signatureHtml,
                },
              })),
              files: files.map(({ file }) => file),
            },
            {
              onSuccess: ({ failed, sent }) => {
                if (failed.length === 0)
                  return onSent(
                    draft.sendAt && {
                      time: sendTimeLabel(draft.sendAt),
                      emails: sent,
                      kept: { ...written, files },
                    },
                  )
                onPartlySent(recipients.filter((row) => failed.includes(row.id)))
                fail(
                  failed.length === recipients.length
                    ? 'The emails didn’t send. Try again.'
                    : `${failed.length} of ${recipients.length} emails didn’t send. The rest went, so trying again only sends to the candidates above.`,
                )
              },
              onError: fail,
            },
          )
        }
      />
    </div>
  )
}

export { BulkEmailComposer }
export type { BulkEmailComposerProps, BulkRecipient, KeptBulkEmail, ScheduledBulkEmail }
