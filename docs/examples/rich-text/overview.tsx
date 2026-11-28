'use client'

import { RichTextInput } from '@/components/ui/rich-text-input'

const DRAFT =
  '<h2>About the role</h2><p>You’ll design the hiring flow for small teams in Lagos, Nairobi and London.</p><h2>What you’ll do</h2><ol><li>Run research with founders</li><li>Ship weekly</li></ol>'

export default function RichTextOverview() {
  return (
    <RichTextInput
      label="Job description"
      helperText="Paste from a doc to keep its headings and lists"
      defaultValue={DRAFT}
      className="w-full max-w-[380px]"
    />
  )
}
