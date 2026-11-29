'use client'

import { FileUpload } from '@/components/ui/file-upload'

export default function FileUploadSizes() {
  return (
    <div className="flex flex-wrap items-start gap-[24px]">
      <FileUpload size="button" label="Button" />
      <FileUpload size="small" label="Small" />
      <FileUpload size="medium" label="Medium" maxSizeMb={5} className="w-[300px]" />
    </div>
  )
}
