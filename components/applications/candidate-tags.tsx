'use client'

import { TagPicker } from '@/components/applications/tag-picker'
import { TAG_COLORS, type Tag } from '@/lib/applications/pipeline'
import { useCreateTag, useSetApplicationTags } from '@/lib/mutations'
import { useTags } from '@/lib/queries'

import type { ReactElement } from 'react'

interface CandidateTagsProps {
  jobId: string
  appId: string
  /** The tags the application has now. */
  applied: ReadonlyArray<Tag>
  /** Whether the person may change tags (the same access as deciding). */
  canEdit: boolean
  /** Whether the person may create company tags (job.manage_any). */
  canCreate: boolean
  onError: (cause: unknown) => void
}

/** The tags of an application, and a menu to add, remove or create one. */
function CandidateTags({
  jobId,
  appId,
  applied,
  canEdit,
  canCreate,
  onError,
}: CandidateTagsProps): ReactElement {
  const tags = useTags()
  const setTags = useSetApplicationTags(jobId)
  const createTag = useCreateTag()
  const appliedIds = applied.map((tag) => tag.id)

  function toggle(tag: Tag, on: boolean): void {
    const next = on ? [...appliedIds, tag.id] : appliedIds.filter((id) => id !== tag.id)
    setTags.mutate({ appId, tagIds: next }, { onError })
  }

  function create(name: string, created: () => void): void {
    // Colours are taken in turn, so neighbouring tags differ.
    const color = TAG_COLORS[(tags.data?.length ?? 0) % TAG_COLORS.length] ?? 'gray'
    createTag.mutate(
      { name, color },
      {
        onSuccess: (tag) => {
          created()
          setTags.mutate({ appId, tagIds: [...appliedIds, tag.id] }, { onError })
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
      onCreate={canCreate ? create : undefined}
      creating={createTag.isPending}
    />
  )
}

export { CandidateTags }
export type { CandidateTagsProps }
