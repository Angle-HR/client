'use client'

// States grid for the file upload: every empty Type in rest and error, as in
// Figma (4944:11786). Hover, focus and dragging show the same look; try them
// on the examples above.
import { FileUpload, type FileUploadSize } from '@/components/ui/file-upload'
import { ImageUpload } from '@/components/ui/file-upload/image-upload'

import { StateTable } from './state-table'

const SIZES: FileUploadSize[] = ['button', 'small', 'medium', 'large']

function FileUploadStates() {
  return (
    <StateTable
      columns={['rest', 'error']}
      rows={[
        ...SIZES.map((size) => ({
          label: size,
          cells: [false, true].map((error) => (
            <FileUpload
              key={`${size}-${error}`}
              size={size}
              fileType="document"
              maxSizeMb={5}
              errorText={error ? 'Upload failed. Try again.' : undefined}
              className={size === 'medium' || size === 'large' ? 'w-[300px]' : undefined}
            />
          )),
        })),
        ...SIZES.filter((s) => s !== 'button').map((size, i) => ({
          label: `image ${size}`,
          divider: i === 0,
          cells: [false, true].map((error) => (
            <ImageUpload
              key={`img-${size}-${error}`}
              size={size}
              maxSizeMb={5}
              errorText={error ? 'Upload failed. Try again.' : undefined}
              className={size === 'medium' || size === 'large' ? 'w-[300px]' : undefined}
            />
          )),
        })),
      ]}
      caption="The empty upload in every Type, at rest and on error. Hover over the fields above to see the hover look; focus and dragging a file over use it too (not in Figma)."
    />
  )
}

export { FileUploadStates }
