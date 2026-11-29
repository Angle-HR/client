type LogoSize = 'sm' | 'lg' | 'favicon'

interface LogoProps {
  size?: LogoSize
  className?: string
}

// Figma: logo icon mark · node 5165:104242 (canonical set — see the
// duplication note below). Same path at every size, scaled via className.
function LogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 23.357 23.357" fill="none" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11.3921 17.8314L11.4652 17.8293C15.0013 18.0764 18.2291 17.0485 19.8211 15.2906C20.5662 14.4679 20.4173 13.257 19.9169 12.2662L17.7516 7.97942L17.6611 7.80016C16.7506 6.16004 13.8972 5.16687 10.6515 5.5017C7.26625 5.85093 4.59371 7.52726 4.1984 9.41509L2.9913 13.2507C2.78328 13.9117 2.85812 14.6496 3.34095 15.1467C4.97846 16.8325 7.98392 17.9181 11.3921 17.8314ZM10.727 6.2338C13.8238 5.91434 16.4813 7.08157 16.6628 8.8409C16.8443 10.6002 14.481 12.2854 11.3843 12.6049C8.28758 12.9243 5.63007 11.7571 5.44857 9.99777C5.26708 8.23845 7.63033 6.55326 10.727 6.2338Z"
        fill="currentColor"
      />
      <path
        d="M10.4144 9.78334C12.4835 9.24685 14.4443 9.49864 15.475 10.3156C14.6244 11.1784 13.1207 11.8426 11.3578 12.0245C9.75567 12.1898 8.28173 11.9211 7.26892 11.3673C8.03896 10.69 9.13549 10.115 10.4144 9.78334Z"
        fill="currentColor"
      />
    </svg>
  )
}

// All values from banner.figma.ts (LOGO). Class strings are spelled out so
// Tailwind can see them.
const markSizeClasses: Record<LogoSize, string> = {
  sm: 'size-[23.36px]',
  lg: 'size-[40.06px]',
  favicon: 'size-[32px]',
}

// The wordmark's 0.5px (0.858px) stroke is an inset shadow: a border that thin
// would round to a whole pixel, and Figma doesn't count it in the layout.
const wordmarkClasses: Record<'sm' | 'lg', string> = {
  sm: 'gap-[4px] rounded-[6px] px-[4px] py-[4.4px] text-[13px] shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-strong)]',
  lg: 'gap-[6.861px] rounded-[10.291px] px-[6.861px] py-[7.547px] text-[22.297px] shadow-[inset_0_0_0_0.858px_var(--color-border-transparent-strong)]',
}

// Figma sets each letter as its own layer, rounds its width up to a whole
// pixel and overlaps the next one by 0.7px (1.2px at 40).
const LETTERS = {
  sm: {
    overlap: '-space-x-[0.7px]',
    O: 'w-[11px]',
    P: 'w-[9px]',
    E: 'w-[8px]',
    N: 'w-[10px]',
    H: 'w-[10px]',
    R: 'w-[9px]',
  },
  lg: {
    overlap: '-space-x-[1.2px]',
    O: 'w-[18px]',
    P: 'w-[15px]',
    E: 'w-[14px]',
    N: 'w-[17px]',
    H: 'w-[17px]',
    R: 'w-[15px]',
  },
} as const

function Word({ text, size }: { text: 'OPEN' | 'HR'; size: 'sm' | 'lg' }) {
  return (
    <span className={`flex ${LETTERS[size].overlap}`}>
      {[...text].map((letter, i) => (
        <span
          key={i}
          className={`text-trim-cap ${LETTERS[size][letter as keyof (typeof LETTERS)['sm']]}`}
        >
          {letter}
        </span>
      ))}
    </span>
  )
}

/**
 * The fixed brand lockup — icon mark + "OPEN HR" wordmark, side by side with
 * no gap.
 *
 * Figma note: two near-identical `logo` component sets exist in the file
 * (node 2672:38472 and node 5165:104242); the second is a superset (it adds
 * the `favicon` size) and is treated as canonical here, per the Outline doc.
 * Flagging the duplicate for design cleanup rather than building against both.
 */
function Logo({ size = 'sm', className = '' }: LogoProps) {
  if (size === 'favicon') {
    return (
      <div className={`inline-flex items-center justify-center bg-bg-primary ${className}`}>
        <LogoMark className={`text-text-primary ${markSizeClasses.favicon}`} />
      </div>
    )
  }

  const isLg = size === 'lg'

  return (
    <div
      role="img"
      aria-label="Open HR"
      className={`inline-flex items-center ${isLg ? 'h-[40px]' : 'h-[24px]'} ${className}`}
    >
      <LogoMark className={`shrink-0 text-text-primary ${markSizeClasses[size]}`} />
      <div
        aria-hidden="true"
        className={`inline-flex items-center font-semibold whitespace-nowrap text-text-primary ${wordmarkClasses[size]}`}
      >
        <Word text="OPEN" size={size} />
        <Word text="HR" size={size} />
      </div>
    </div>
  )
}

export { Logo }
export type { LogoProps, LogoSize }
