'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { RichTextInput } from '@/components/ui/rich-text-input'

const DRAFT =
  '<h2>About the role</h2><p>A product designer to own hiring for small teams.</p><h2>What you’ll do</h2><ul><li>Talk to founders every week</li><li>Design, test and ship</li></ul>'

export default function RichTextAction() {
  const [html, setHtml] = useState('')
  return (
    <RichTextInput
      label="Job description"
      helperText="Clear and specific wins"
      errorText={html ? undefined : 'Add a description, or generate one'}
      value={html}
      onChange={setHtml}
      toolbarAction={
        <Button
          variant="tertiary"
          accent="blue"
          size="sm"
          iconPrefix={<MaskIcon src="/dashboard/icons/sparkles-solid.svg" size={14} />}
          onClick={() => setHtml(DRAFT)}
        >
          Generate
        </Button>
      }
      className="w-full max-w-[380px]"
    />
  )
}
