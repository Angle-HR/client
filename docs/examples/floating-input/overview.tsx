'use client'

import { useState } from 'react'

import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { ListItemDefault } from '@/components/ui/list'

const SECTIONS = [
  {
    title: 'Job',
    items: [
      { label: 'View applicants', icon: 'user-circle' },
      { label: 'Edit job', icon: 'pencil-square' },
      { label: 'Duplicate', icon: 'document-duplicate' },
    ],
  },
  {
    title: 'Share',
    items: [
      { label: 'Copy link', icon: 'link' },
      { label: 'Export', icon: 'arrow-up-tray' },
    ],
  },
]

export default function FloatingInputOverview() {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const match = (label: string) => label.toLowerCase().includes(query.trim().toLowerCase())

  return (
    // Always on the page, so it doesn't take focus when the page loads.
    <FloatingInput
      autoFocusSearch={false}
      search={
        <FloatingInputSearch
          aria-label="Search actions"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      }
      listProps={{ 'aria-label': 'Job actions' }}
    >
      {SECTIONS.map((section) => {
        const items = section.items.filter((item) => match(item.label))
        if (items.length === 0) return null
        return (
          <FloatingInputSection key={section.title} title={section.title}>
            {items.map((item) => (
              <ListItemDefault
                key={item.label}
                mainText={item.label}
                icon={<MaskIcon src={`/dashboard/icons/${item.icon}-outline.svg`} size={14} />}
                selected={picked === item.label}
                onClick={() => setPicked(item.label)}
              />
            ))}
          </FloatingInputSection>
        )
      })}
    </FloatingInput>
  )
}
