type FileFormat = 'image' | 'excel' | 'csv' | 'json' | 'word' | 'pdf'

interface FileTypeItemProps {
  type: FileFormat
  className?: string
  style?: React.CSSProperties
}

/** The company images Figma puts on the Word, PDF and Excel tiles (and in the file list). */
const GLYPH_SRC: Record<'word' | 'pdf' | 'excel' | 'json', string> = {
  word: '/icons/file-types/glyph-word.svg',
  pdf: '/icons/file-types/glyph-pdf.svg',
  excel: '/icons/file-types/glyph-excel.svg',
  json: '/icons/file-types/glyph-json.svg',
}

/** CSV and JSON tiles carry a coloured label instead of an image. */
const LABELS = {
  csv: { text: 'CSV', bg: 'bg-green-4', left: 10.1 },
  json: { text: 'JSON', bg: 'bg-aqua-4', left: 8.1 },
} as const

/**
 * Figma's FileTypeItem (4935:41810): a 39.6 × 55.8 paper tile, bg/secondary
 * with a 0.45px inside stroke, 4.5px corners and a soft drop shadow. Built
 * from tokens rather than an export so it follows the theme.
 */
function FileTypeItem({ type, className = '', style }: FileTypeItemProps) {
  const bar = (
    <span className="absolute top-[35.1px] left-[6.3px] h-[3.6px] w-[27px] bg-bg-transparent-medium" />
  )
  return (
    <span
      aria-hidden="true"
      data-file-type={type}
      style={style}
      className={`relative block h-[55.8px] w-[39.6px] shrink-0 overflow-hidden rounded-[4.5px] bg-bg-secondary shadow-[inset_0_0_0_0.45px_var(--color-border-transparent-medium),0_0.45px_0.9px_rgb(0_0_0/0.08)] ${className}`}
    >
      {type === 'image' ? (
        // eslint-disable-next-line @next/next/no-img-element -- a fixed illustration
        <img
          src="/icons/file-types/image-art.svg"
          alt=""
          width={22.5}
          height={30.7}
          className="absolute top-[12.7px] left-[9.5px] h-[30.7px] w-[22.5px]"
        />
      ) : type === 'csv' || type === 'json' ? (
        <>
          {bar}
          <span
            style={{ left: LABELS[type].left }}
            className={`absolute top-[19.1px] inline-flex rounded-[3.6px] px-[2.7px] py-[3.6px] text-[6.59px] font-semibold text-white text-trim-cap ${LABELS[type].bg}`}
          >
            {LABELS[type].text}
          </span>
        </>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a fixed brand mark */}
          <img
            src={GLYPH_SRC[type]}
            alt=""
            width={14.4}
            height={14.4}
            className="absolute top-[17.1px] left-[12.6px] size-[14.4px] rounded-[3.6px]"
          />
          {bar}
        </>
      )}
    </span>
  )
}

export { FileTypeItem, GLYPH_SRC }
export type { FileTypeItemProps, FileFormat }
