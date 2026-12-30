'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { TagPicker } from '@/components/applications/tag-picker'
import { useMenuChanges, type MenuChange } from '@/components/applications/use-menu-changes'
import { TAG_COLORS, type Tag } from '@/lib/applications/pipeline'
import { firstName } from '@/lib/applications/stages'
import { useCreateTag, useSetApplicationTags } from '@/lib/mutations'
import { useTags } from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { ApplicantDetail } from '@/lib/applications/api'
import type { ReactElement } from 'react'

interface CandidateTagsProps {
  jobId: string
  appId: string
  candidateName: string
  /** The tags the application has now. */
  applied: ReadonlyArray<Tag>
  /** Whether the person may change tags (the same access as deciding). */
  canEdit: boolean
  /** Whether the person may create company tags (job.manage_any). */
  canCreate: boolean
  onError: (cause: unknown) => void
  onToast: (toast: Omit<JobToastState, 'id'>) => void
}

/** The tags of an application, and a menu to add, remove or create one. */
function CandidateTags({
  jobId,
  appId,
  candidateName,
  applied,
  canEdit,
  canCreate,
  onError,
  onToast,
}: CandidateTagsProps): ReactElement {
  const tags = useTags()
  const setTags = useSetApplicationTags(jobId)
  const createTag = useCreateTag()
  const queryClient = useQueryClient()

  /** On top of the tags they have at that moment: others may have changed before an Undo. */
  function save(changes: MenuChange<Tag>[]): Promise<unknown> {
    const record = queryClient.getQueryData<ApplicantDetail>(queryKeys.application(jobId, appId))
    const others = (record?.tags ?? applied)
      .map(({ id }) => id)
      .filter((id) => !changes.some(({ item }) => item.id === id))
    const added = changes.filter(({ on }) => on).map(({ item }) => item.id)
    return setTags.mutateAsync({ appId, tagIds: [...others, ...added] })
  }

  // Not in Figma: every change to a candidate can be undone (the user's call, 30 Dec).
  const [menuOpen, setMenuOpen] = useState(false)
  const noteChange = useMenuChanges(menuOpen, appId, (changes: MenuChange<Tag>[]) => {
    const [first] = changes
    const to = firstName(candidateName)
    const what = changes.length === 1 ? first!.item.name : `${changes.length} tags`
    onToast({
      kind: 'done',
      message: changes.some(({ on }) => on !== first!.on)
        ? `Tags updated for ${to}`
        : `${what} ${first!.on ? 'added to' : 'removed from'} ${to}`,
      onUndo: () => void save(changes.map(({ item, on }) => ({ item, on: !on }))).catch(onError),
    })
  })

  function toggle(tag: Tag, on: boolean): void {
    const saved = save([{ item: tag, on }])
    saved.catch(onError)
    noteChange(tag, on, saved)
  }

  function create(name: string, created: () => void): void {
    // Colours are taken in turn, so neighbouring tags differ.
    const color = TAG_COLORS[(tags.data?.length ?? 0) % TAG_COLORS.length] ?? 'gray'
    createTag.mutate(
      { name, color },
      {
        onSuccess: (tag) => {
          created()
          toggle(tag, true)
        },
        onError,
      },
    )
  }

  return (
    <TagPicker
      tags={tags.data ?? []}
      loading={tags.isPending}
      applied={applied}
      onToggle={canEdit ? toggle : undefined}
      onOpenChange={setMenuOpen}
      onCreate={canCreate ? create : undefined}
      creating={createTag.isPending}
    />
  )
}

export { CandidateTags }
export type { CandidateTagsProps }
