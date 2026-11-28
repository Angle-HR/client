'use client'

import { InputCode } from '@/components/ui/input-code'

export default function CodeInputOverview() {
  return (
    <InputCode
      label="Webhook payload"
      helperText="Sent with every employee.created event"
      defaultValue={'{\n  "event": "employee.created",\n  "status": "open"\n}'}
      className="w-full max-w-[360px]"
    />
  )
}
