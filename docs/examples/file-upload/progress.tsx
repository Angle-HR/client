'use client'

import { useEffect, useState } from 'react'

import { TextButton } from '@/components/ui/button'
import { FileUploadedItem, type FileUploadedItemProps } from '@/components/ui/file-upload'

import { downloadSample } from './download-sample'

type Item = Pick<FileUploadedItemProps, 'fileName' | 'fileType' | 'state' | 'progress' | 'wrapped'>

const START: Item[] = [
  { fileName: 'Resume.pdf', fileType: 'pdf', state: 'loading', progress: 42 },
  { fileName: 'Portfolio.pdf', fileType: 'pdf', state: 'success' },
  { fileName: 'References.docx', fileType: 'word', state: 'error', progress: 60 },
  { fileName: 'Offer letter.pdf', fileType: 'pdf', state: 'loading', progress: 70, wrapped: true },
  { fileName: 'Payroll.csv', fileType: 'csv', state: 'completed', wrapped: true },
]

export default function FileUploadProgress() {
  const [items, setItems] = useState(START)

  // Pretend upload: files still loading move on every half second.
  useEffect(() => {
    const timer = setInterval(() => {
      setItems((all) =>
        all.map((item) => {
          if (item.state !== 'loading') return item
          const progress = Math.min((item.progress ?? 0) + 4, 100)
          return { ...item, progress, state: progress === 100 ? 'success' : 'loading' }
        }),
      )
    }, 500)
    return () => clearInterval(timer)
  }, [])

  const update = (name: string, change: Partial<Item> | null) =>
    setItems((all) =>
      change === null
        ? all.filter((i) => i.fileName !== name)
        : all.map((i) => (i.fileName === name ? { ...i, ...change } : i)),
    )

  return (
    <div className="flex w-full max-w-[380px] flex-col gap-[16px]">
      {items.map((item) => (
        <FileUploadedItem
          key={item.fileName}
          {...item}
          onRemove={() => update(item.fileName, null)}
          onRetry={() => update(item.fileName, { state: 'loading', progress: 0 })}
          onDownload={item.state === 'completed' ? () => downloadSample(item.fileName) : undefined}
        />
      ))}
      {items.length < START.length && (
        <TextButton
          size="sm"
          underline="hover"
          onClick={() => setItems(START)}
          className="self-start"
        >
          Put the files back
        </TextButton>
      )}
    </div>
  )
}
