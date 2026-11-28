'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { InputCode } from '@/components/ui/input-code'

const SAMPLE = '{\n  "job_id": "JOB-20260426-001",\n  "status": "open"\n}'

export default function CodeInputValidation() {
  const [code, setCode] = useState('{\n  "job_id": "JOB-20260426-001",\n')
  let error = ''
  try {
    if (code.trim()) JSON.parse(code)
  } catch {
    error = 'This isn’t valid JSON yet.'
  }

  return (
    <InputCode
      label="Job data"
      helperText="Paste a job as JSON"
      errorText={error || undefined}
      value={code}
      onChange={(e) => setCode(e.target.value)}
      secondaryAction={
        <Button
          variant="tertiary"
          accent="blue"
          size="sm"
          iconPrefix={<MaskIcon src="/dashboard/icons/sparkles-solid.svg" size={14} />}
          onClick={() => setCode(SAMPLE)}
        >
          Generate
        </Button>
      }
      className="w-full max-w-[360px]"
    />
  )
}
