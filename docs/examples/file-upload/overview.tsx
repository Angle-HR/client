'use client'

import { useEffect, useRef, useState } from 'react'

import { FileUpload, type UploadedFile } from '@/components/ui/file-upload'

import { downloadSample } from './download-sample'

function formatOf(name: string): UploadedFile['type'] {
  const ext = name.split('.').pop()?.toLowerCase()
  if (ext === 'pdf') return 'pdf'
  if (ext === 'csv') return 'csv'
  if (ext === 'json') return 'json'
  if (ext === 'xls' || ext === 'xlsx') return 'excel'
  if (['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext ?? '')) return 'image'
  return 'word'
}

export default function FileUploadOverview() {
  const [files, setFiles] = useState<UploadedFile[]>([])
  const timer = useRef<ReturnType<typeof setInterval>>(undefined)

  // Pretend upload: every file still loading moves 20% every 300ms.
  useEffect(() => {
    timer.current = setInterval(() => {
      setFiles((all) =>
        all.map((f) => {
          if (f.state !== 'loading') return f
          const progress = (f.progress ?? 0) + 20
          return progress >= 100 ? { ...f, state: 'completed', progress: 100 } : { ...f, progress }
        }),
      )
    }, 300)
    return () => clearInterval(timer.current)
  }, [])

  return (
    <FileUpload
      label="Supporting documents"
      helperText="We only use these for your application"
      fileType="document"
      maxSizeMb={5}
      multiple
      files={files}
      onFilesSelected={(picked) =>
        setFiles((all) => [
          ...all,
          ...picked.map((file) => ({
            id: `${file.name}-${file.lastModified}-${Math.random()}`,
            name: file.name,
            type: formatOf(file.name),
            state: 'loading' as const,
            progress: 0,
          })),
        ])
      }
      onRemoveFile={(id) => setFiles((all) => all.filter((f) => f.id !== id))}
      onDownloadFile={(id) => {
        const file = files.find((f) => f.id === id)
        if (file) downloadSample(file.name)
      }}
      className="w-full max-w-[380px]"
    />
  )
}
