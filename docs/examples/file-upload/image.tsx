'use client'

import { useState } from 'react'

import { ImageUpload } from '@/components/ui/file-upload'

export default function FileUploadImage() {
  const [image, setImage] = useState<{ url: string; name: string }>()

  return (
    <div className="flex flex-wrap items-start gap-[24px]">
      <ImageUpload
        size="small"
        label="Company logo"
        imageUrl={image?.url}
        imageName={image?.name}
        onImageSelected={(file) => setImage({ url: URL.createObjectURL(file), name: file.name })}
        onRemoveImage={() => setImage(undefined)}
      />
      <ImageUpload
        size="large"
        label="Cover image"
        maxSizeMb={5}
        imageUrl={image?.url}
        imageName={image?.name}
        onImageSelected={(file) => setImage({ url: URL.createObjectURL(file), name: file.name })}
        onRemoveImage={() => setImage(undefined)}
        className="w-[300px]"
      />
    </div>
  )
}
