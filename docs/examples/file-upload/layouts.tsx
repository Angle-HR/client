'use client'

import { useState } from 'react'

import { FileUpload, type UploadedFile } from '@/components/ui/file-upload'

import { downloadSample } from './download-sample'

const FILES: UploadedFile[] = [
  { id: '1', name: 'Resume.pdf', type: 'pdf' },
  { id: '2', name: 'Cover letter.docx', type: 'word' },
  { id: '3', name: 'Salary bands.xlsx', type: 'excel' },
]

export default function FileUploadLayouts() {
  const [files, setFiles] = useState(FILES)
  const shared = {
    files,
    onRemoveFile: (id: string) => setFiles((all) => all.filter((f) => f.id !== id)),
    onDownloadFile: (id: string) => {
      const file = files.find((f) => f.id === id)
      if (file) downloadSample(file.name)
    },
    onFilesSelected: (picked: File[]) =>
      setFiles((all) => [
        ...all,
        ...picked.map((file, i) => ({
          id: `${Date.now()}-${i}`,
          name: file.name,
          type: 'pdf' as const,
        })),
      ]),
  }

  return (
    <div className="grid w-full gap-[32px] sm:grid-cols-2">
      <FileUpload label="List" {...shared} />
      <FileUpload label="List plain" uploadedLayout="list-plain" {...shared} />
      <FileUpload label="Grid, wrapped" uploadedLayout="grid" wrapped {...shared} />
      <FileUpload label="Single, wrapped" uploadedLayout="single" wrapped {...shared} />
    </div>
  )
}
