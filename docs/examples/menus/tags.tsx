'use client'

import { useState } from 'react'

import { TagPicker } from '@/components/applications/tag-picker'
import { TAG_COLORS } from '@/lib/applications/pipeline'

import type { Tag } from '@/lib/applications/pipeline'

const TAGS: Tag[] = [
  { id: 'portfolio', name: 'Strong portfolio', color: 'green' },
  { id: 'referral', name: 'Referral', color: 'blue' },
  { id: 'visa', name: 'Needs visa', color: 'orange' },
]

// The candidate panel's tags. Not in Figma.
export default function MenusTags() {
  const [tags, setTags] = useState(TAGS)
  const [applied, setApplied] = useState<Tag[]>(TAGS.slice(0, 2))
  return (
    <TagPicker
      tags={tags}
      applied={applied}
      onToggle={(tag, on) =>
        setApplied(on ? [...applied, tag] : applied.filter((each) => each.id !== tag.id))
      }
      onCreate={(name, created) => {
        const tag = { id: name, name, color: TAG_COLORS[tags.length % TAG_COLORS.length] ?? 'gray' }
        setTags([...tags, tag])
        setApplied([...applied, tag])
        created()
      }}
    />
  )
}
