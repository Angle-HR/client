interface BannerInfoProps {
  title: string
  body: string
  className?: string
}

/**
 * A static two-line informational block for longer-form notices (legal,
 * compliance, policy context) — not a dismissible status message, see
 * BannerSmall for that. Figma: Banner/info, node 4333:38604, one variant.
 */
function BannerInfo({ title, body, className = '' }: BannerInfoProps) {
  return (
    // Figma (banner.figma.ts, BANNER_INFO): a 1px rule down the left that isn't
    // counted in the layout, so 9px + 1px on the left; 4px top and bottom, and
    // 12px between the title and body, both trimmed to cap height.
    <div
      role="note"
      className={`flex flex-col gap-[12px] border-l border-border-banner-info py-[4px] pr-[10px] pl-[9px] ${className}`}
    >
      <p className="text-trim-cap-lines text-body-s leading-19_5 font-medium text-text-blue-accent">
        {title}
      </p>
      <p className="text-trim-cap-lines text-body-xs leading-19_2 text-text-secondary">{body}</p>
    </div>
  )
}

export { BannerInfo }
export type { BannerInfoProps }
