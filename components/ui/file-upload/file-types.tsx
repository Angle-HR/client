import { FileTypeItem } from './file-type-item'
import { FILE_TYPES } from './file-upload.figma'

type FileTypesVariant = 'image' | 'document' | 'spreadsheet'

interface FileTypesProps {
  fileTypes: FileTypesVariant
  className?: string
}

/**
 * Figma's FileType(s) (4937:48058): the tiles above the dropzone text, fanned
 * out in a 138 × 70 frame. Each tile is placed by its own top-left corner and
 * turned about it, as Figma does (Figma's angles are anticlockwise).
 */
function FileTypes({ fileTypes, className = '' }: FileTypesProps) {
  return (
    <div aria-hidden="true" className={`relative mx-auto h-[70px] w-[138px] shrink-0 ${className}`}>
      {FILE_TYPES[fileTypes].map(({ type, x, y, rotation }) => (
        <FileTypeItem
          key={type}
          type={type}
          className="absolute! origin-top-left"
          style={{ left: x, top: y, transform: rotation ? `rotate(${-rotation}deg)` : undefined }}
        />
      ))}
    </div>
  )
}

export { FileTypes }
export type { FileTypesProps, FileTypesVariant }
