'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import { MaskIcon } from '../icons/mask-icon'
import { HIDE_NATIVE, Scrollbar } from '../list/scrollbar'

type SlotsBackground = 'neutral' | 'light'
type SlotsShadow = 'xsmall' | 'small' | 'medium' | 'large'
type SlotsPadding = 'default' | 'tight'

interface SlotsProps {
  children: ReactNode
  background?: SlotsBackground
  shadow?: SlotsShadow
  /** `default` is 4px top and bottom, 8px each side; `tight` is 4px all round. Large sets its own. */
  padding?: SlotsPadding
  /** Space between the children. Figma pairs 4px with `default` padding and 0 with `tight`. */
  gap?: 0 | 4
  /** Scrolls its content, with Figma's scrollbar on the right edge and a fade hint at the bottom. */
  scrollable?: boolean
  className?: string
  style?: CSSProperties
}

// Each also tells the fade which colour it sits on (--fade-surface).
const bgClasses: Record<SlotsBackground, string> = {
  neutral: 'bg-bg-secondary [--fade-surface:var(--color-bg-secondary)]',
  light: 'bg-bg-light',
}

const shadowClasses: Record<SlotsShadow, string> = {
  xsmall: 'shadow-slots-xsmall',
  small: 'shadow-slots-small',
  medium: 'shadow-md',
  large: 'shadow-lg',
}

const paddingClasses: Record<SlotsPadding, string> = {
  default: 'px-[8px] py-[4px]',
  tight: 'p-[4px]',
}

// Large is its own card in Figma: always bg/light with 14px corners, padded
// 5px all round on Nuetral and 8px on Light (slots.figma.ts).
const largePadding: Record<SlotsBackground, string> = {
  neutral: 'p-[5px]',
  light: 'p-[8px]',
}

function Slots({
  children,
  background = 'neutral',
  shadow = 'medium',
  padding = 'default',
  gap = padding === 'tight' ? 0 : 4,
  scrollable = false,
  className = '',
  style,
}: SlotsProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const [atBottom, setAtBottom] = useState(true)
  const [overflowing, setOverflowing] = useState(false)

  useEffect(() => {
    if (!scrollable) return
    const el = contentRef.current
    if (!el) return

    function update() {
      if (!el) return
      setOverflowing(el.scrollHeight > el.clientHeight + 1)
      setAtBottom(el.scrollTop + el.clientHeight >= el.scrollHeight - 1)
    }

    update()
    el.addEventListener('scroll', update)
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [scrollable])

  // The hairline is an inset outline, so like a Figma stroke it takes no
  // layout space and the content starts exactly at the padding. Figma uses
  // border/Transparent/medium for Large and for Light with tight padding;
  // border/light everywhere else.
  const large = shadow === 'large'
  const border =
    large || (background === 'light' && padding === 'tight')
      ? 'outline-border-transparent-medium'
      : 'outline-border-light'
  const fill = large ? 'bg-bg-light' : bgClasses[background]
  const pad = large ? largePadding[background] : paddingClasses[padding]

  // Only one position utility may ever be present at once. Tailwind's
  // cascade order (not class-attribute order) decides which wins when two
  // conflicting utilities are both present, so naively appending a
  // caller-supplied `absolute` after this component's own `relative` does
  // NOT override it — both end up in the stylesheet and `relative` wins
  // regardless of where it appears in the string. Any non-static position
  // still gives the fade-hint children a containing block, so this is safe.
  const needsOwnPositioning = !/\b(absolute|fixed|sticky|static)\b/.test(className)

  return (
    <div
      className={`${needsOwnPositioning ? 'relative ' : ''}flex overflow-clip ${large ? 'rounded-xl-14' : 'rounded-lg-10'} outline-[0.5px] -outline-offset-[0.5px] ${border} ${fill} ${shadowClasses[shadow]} ${className}`}
      style={style}
    >
      <div
        ref={contentRef}
        // overscroll-contain: scrolling past the end of the list doesn't carry
        // on into the page behind it (not in Figma).
        className={`flex min-w-0 flex-1 flex-col ${gap ? 'gap-[4px]' : ''} ${pad} ${scrollable ? `overflow-y-auto overscroll-contain ${HIDE_NATIVE}` : ''}`}
      >
        {children}
      </div>
      {/* Left out on request (1 Dec 2026): Figma's top fade and chevron. */}
      {scrollable && overflowing && <Fade edge="bottom" hidden={atBottom} />}
      {scrollable && <Scrollbar target={contentRef} />}
    </div>
  )
}

/**
 * Figma's Scrolling-list-item: a 28px fade with a 10px chevron in text/light,
 * 4px from the outer edge. Not Figma's inverted gradient tokens: in dark mode
 * they end in near-black on a dark grey menu, a band of a different colour.
 * The fade goes from the menu's own colour (--fade-surface, bg/light unless
 * set) to clear instead (the user's call, 29 Dec). It stays 0.5px inside the
 * panel, with the panel's own corners: the hairline is the panel's outline, and
 * the fade is drawn over it (the border was missing round the end of a list).
 */
function Fade({ edge, hidden }: { edge: 'top' | 'bottom'; hidden: boolean }) {
  const top = edge === 'top'
  return (
    <div
      aria-hidden="true"
      data-slots-fade={edge}
      className={`pointer-events-none absolute inset-x-[0.5px] flex h-[28px] justify-center from-(--fade-surface,var(--color-bg-light)) to-transparent text-text-light transition-opacity duration-120 ease-out ${top ? 'top-[0.5px] items-start rounded-t-[inherit] bg-gradient-to-b pt-[3.5px]' : 'bottom-[0.5px] items-end rounded-b-[inherit] bg-gradient-to-t pb-[3.5px]'} ${hidden ? 'opacity-0' : 'opacity-100'}`}
    >
      <MaskIcon src={`/dashboard/icons/chevron-${top ? 'up' : 'down'}-outline.svg`} size={10} />
    </div>
  )
}

export { Slots, Fade as ScrollFade }
export type { SlotsProps, SlotsBackground, SlotsShadow, SlotsPadding }
