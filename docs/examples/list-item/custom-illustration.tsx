'use client'

import { useState } from 'react'

import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { ListItemCustomIllustration } from '@/components/ui/list'

export default function ListItemCustomIllustrationExample() {
  const [choice, setChoice] = useState<'ai' | 'blank'>('ai')
  return (
    <ul
      role="listbox"
      aria-label="How to start the job post"
      className="flex w-[458px] max-w-full flex-col gap-[8px]"
    >
      <ListItemCustomIllustration
        title="Create with AI"
        subText="Describe the role and AI drafts it for you."
        selected={choice === 'ai'}
        onClick={() => setChoice('ai')}
      />
      <ListItemCustomIllustration
        title="Start from scratch"
        subText="Write the job post yourself."
        showTag={false}
        illustration={
          <span className="flex h-[36px] w-[47.2px] items-center justify-center rounded-[10.06px] text-text-secondary shadow-[inset_0_0_0_0.387px_var(--color-text-light)]">
            <MaskIcon src="/dashboard/icons/pencil-solid.svg" size={16} />
          </span>
        }
        selected={choice === 'blank'}
        onClick={() => setChoice('blank')}
      />
    </ul>
  )
}
