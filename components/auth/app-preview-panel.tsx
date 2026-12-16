import { Avatar, Skeleton } from '@/components/ui'
import { MaskIcon } from '@/components/ui/icons/mask-icon'

/**
 * The right-hand column of the split auth layout: a still preview of the app a
 * visitor is signing up for, drawn as a skeleton so it reads as "your workspace,
 * loading" rather than as real data.
 *
 * Purely decorative and `aria-hidden` at the call site, so nothing here is a
 * control and none of it is keyboard reachable. The window is deliberately wider
 * than its container and clipped on the right, matching the Figma frame where the
 * preview bleeds off the edge of the screen.
 *
 * The icons are the Figma exports, whose fills are baked in for light mode
 * (#141414, #666666, #999999). They are drawn through MaskIcon in the colours
 * the real sidebar gives the same icons, so they stay visible in dark mode.
 */

/** One greyed-out placeholder row standing in for a nav item. */
function SkeletonRow() {
  return (
    <div className="flex h-[27px] w-[204px] items-center overflow-hidden rounded-sm-7 px-[8px] py-[5px]">
      {/* Still: the preview never finishes loading, so a sweep would only pull
          the eye from the form. */}
      <Skeleton animated={false} className="h-full w-full" />
    </div>
  )
}

interface NavGroupProps {
  title: string
  /** Placeholder rows above the optional named item. */
  rowsBefore: number
  /** Placeholder rows below it. */
  rowsAfter?: number
  /** The one item shown with real text, e.g. "Interview". */
  namedItem?: string
}

function NavGroup({ title, rowsBefore, rowsAfter = 0, namedItem }: NavGroupProps) {
  return (
    <div className="flex w-[204px] flex-col items-start">
      <div className="flex h-[28px] items-center justify-center gap-[4px] overflow-hidden px-[8px] py-[7px]">
        <span className="text-body-xs font-medium leading-19_2 whitespace-nowrap text-text-secondary">
          {title}
        </span>
        <MaskIcon src="/auth/preview/chevron-down.svg" size={10} className="text-text-secondary" />
      </div>
      <div className="flex w-full flex-col items-start gap-[2px]">
        {Array.from({ length: rowsBefore }, (_, i) => (
          <SkeletonRow key={`before-${i}`} />
        ))}
        {namedItem ? (
          <div className="flex h-[27px] w-[204px] items-center gap-[8px] overflow-hidden rounded-sm-7 px-[8px] py-[7px]">
            <MaskIcon
              src="/auth/preview/chat-bubble.svg"
              size={13}
              className="text-text-secondary"
            />
            <span className="text-body-s font-medium leading-19_5 text-text-secondary">
              {namedItem}
            </span>
          </div>
        ) : null}
        {Array.from({ length: rowsAfter }, (_, i) => (
          <SkeletonRow key={`after-${i}`} />
        ))}
      </div>
    </div>
  )
}

interface AppPreviewPanelProps {
  /**
   * Name of the workspace being set up — the person's first name for an
   * individual, the business name for a company. Empty until they type one, and
   * the preview's avatar and label stay blank until then.
   */
  workspaceName?: string
}

function AppPreviewPanel({ workspaceName }: AppPreviewPanelProps) {
  const name = workspaceName?.trim() ?? ''
  const initial = name.slice(0, 1).toUpperCase()

  return (
    <div className="relative h-full w-full overflow-hidden rounded-lg-12 bg-bg-primary">
      {/* Figma's "gradient" layer behind the window, the same in light and dark
          on every sign-up and onboarding frame (e.g. 12475:176928): 36 angular
          and linear gradient layers and 21 blurred stars. It's Figma's own
          render of the panel's 700 × 872 (public/auth/preview/gradient.webp),
          since rebuilding those layers in CSS would only approximate them and
          cost a lot to paint. It covers the panel as the panel scales, pinned
          bottom-left so the glow along the bottom edge stays in view. */}
      <div
        className="absolute inset-0 bg-[url(/auth/preview/gradient.webp)] bg-cover bg-left-bottom"
        data-preview-gradient
      />
      {/* Figma anchors the window inside the panel and lets it run past the right
          and bottom edges, where the panel clips it. */}
      <div className="absolute top-[21.79%] right-[-35.86%] bottom-[-17.2%] left-[15.71%] overflow-hidden rounded-lg-12 border border-border-notification bg-bg-primary">
        <div className="flex h-full">
          <div className="flex w-[220px] shrink-0 flex-col gap-[8px] px-[8px] py-[12px]">
            {/* Company selector */}
            <div className="flex w-[204px] items-center gap-[12px]">
              <div className="flex min-w-0 items-center gap-[8px] rounded-sm-8 p-[7px]">
                {initial ? (
                  <Avatar size={16} circular={false} colour="aqua" text={initial} />
                ) : (
                  // Before a name is typed: an empty skeleton tile the avatar's size.
                  <span className="size-[16px] shrink-0 rounded-xs-4 border-[0.5px] border-border-transparent-lighter bg-bg-gradient-transparent-light" />
                )}
                <span className="flex min-w-0 items-center gap-[2px]">
                  {/* One line, cut with "…" at the real sidebar's 108px
                      (CompanySelectorItem), so a long business name previews
                      as it will look once the workspace exists. */}
                  {/* One line tall even while empty, so typing the first
                      letter doesn't grow the row and nudge the preview down. */}
                  <span className="min-h-[1lh] max-w-[108px] truncate text-body-s leading-19_5 font-semibold text-text-primary">
                    {name}
                  </span>
                  <MaskIcon
                    src="/auth/preview/chevron-down-sm.svg"
                    size={10}
                    className="text-text-secondary"
                  />
                </span>
              </div>
              <span className="flex flex-1 justify-end px-[3px] py-[2px]">
                <span className="flex size-[24px] items-center justify-center rounded-sm-7">
                  <MaskIcon
                    src="/auth/preview/sidebar.svg"
                    size={14}
                    className="text-text-tertiary"
                  />
                </span>
              </span>
            </div>

            <div className="flex flex-col gap-[13px]">
              <div className="flex flex-col gap-[2px]">
                <SkeletonRow />
                <SkeletonRow />
              </div>
              <NavGroup title="Hiring" rowsBefore={3} namedItem="Interview" rowsAfter={1} />
              <NavGroup title="Team" rowsBefore={4} />
            </div>

            <div className="mt-auto flex flex-col gap-[8px]">
              <span className="flex h-[24px] items-center justify-center rounded-sm-7 border border-border-btn-default-sec-rest px-[8px] text-body-s font-medium leading-19_5 whitespace-nowrap text-text-btn-default-secondary">
                Send us feedback
              </span>
              <span className="flex h-[27px] items-center gap-[8px] py-[7px] pr-[1px] pl-[8px]">
                <MaskIcon
                  src="/auth/preview/question-mark.svg"
                  size={13}
                  className="text-text-tertiary"
                />
                <span className="text-body-s leading-19_5 text-text-secondary">Help</span>
              </span>
            </div>
          </div>

          {/* Main content area of the previewed app. */}
          <div className="my-[4px] mr-[4px] flex-1 rounded-lg-10 border border-border-transparent-medium bg-bg-secondary" />
        </div>
      </div>
    </div>
  )
}

export { AppPreviewPanel }
