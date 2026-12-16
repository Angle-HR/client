import type { CSSProperties, ReactNode } from 'react'

/**
 * Figma's icon/spinner-dual, Type=Solid (6073:73366), from its export: ten dots
 * round the centre, 36° apart. Figma's dots scale with the icon, so this one
 * drawing serves any size (17px in the verification dialog).
 *
 * Not in Figma, whose dots are two tones (seven in the text colour, three in
 * text/Tetiary): the designer asked for a gradient (16 Dec 2026). The dots
 * fade in even steps from the text colour at the leading dot to text/Tetiary
 * at the last, mixed in oklab so every step looks the same size.
 *
 * It turns clockwise, once every 1.5s at an even speed (animate-spin-slow),
 * like the sidebar's RingSpinner, so the brightest dot leads and the rest
 * trail behind it. Not in Figma, whose spinner is still; the design's
 * "in progress" states asked for it.
 */
const DOTS = [
  // The leading dot, at the bottom left, then anticlockwise round to the last.
  'M4.53234 12.465C4.0668 12.9305 3.30169 12.9352 2.92448 12.3956C2.54727 11.856 2.81445 11.139 3.41157 10.8617L4.77631 10.2279C5.08288 10.0855 5.44274 10.2228 5.6364 10.4998C5.83006 10.7768 5.83536 11.1619 5.59635 11.4009L4.53234 12.465Z',
  'M7.63527 14.0408C7.53402 14.6913 6.91899 15.1464 6.29609 14.9333C5.67318 14.7201 5.46595 13.9836 5.78448 13.4074L6.51251 12.0905C6.67605 11.7947 7.04759 11.6932 7.3674 11.8027C7.6872 11.9121 7.91868 12.2199 7.86669 12.5539L7.63527 14.0408Z',
  'M9.36019 14.0407C9.46144 14.6912 10.0765 15.1464 10.6994 14.9332C11.3223 14.7201 11.5295 13.9835 11.211 13.4074L10.4829 12.0905C10.3194 11.7946 9.94787 11.6932 9.62807 11.8026C9.30826 11.912 9.07679 12.2199 9.12877 12.5539L9.36019 14.0407Z',
  'M12.4631 12.4649C12.9287 12.9304 13.6938 12.9351 14.071 12.3955C14.4482 11.8559 14.181 11.139 13.5839 10.8616L12.2191 10.2278C11.9126 10.0854 11.5527 10.2227 11.3591 10.4997C11.1654 10.7768 11.1601 11.1619 11.3991 11.4009L12.4631 12.4649Z',
  'M14.0234 7.5424C14.6721 7.43003 15.3002 7.86696 15.2977 8.52532C15.2952 9.18369 14.6638 9.61583 14.0159 9.49855L12.5353 9.23048C12.2027 9.17026 11.9876 8.85077 11.9889 8.51276C11.9901 8.17476 12.2077 7.8569 12.5407 7.79922L14.0234 7.5424Z',
  'M12.4631 4.53411C12.9287 4.06858 13.6938 4.06391 14.071 4.6035C14.4482 5.1431 14.181 5.86006 13.5839 6.13737L12.2191 6.7712C11.9126 6.91357 11.5527 6.77631 11.3591 6.49928C11.1654 6.22225 11.1601 5.83714 11.3991 5.59813L12.4631 4.53411Z',
  'M9.36019 2.95831C9.46144 2.30777 10.0765 1.85263 10.6994 2.06579C11.3223 2.27895 11.5295 3.01548 11.211 3.59166L10.4829 4.90856C10.3194 5.20437 9.94787 5.30585 9.62807 5.19641C9.30826 5.08697 9.07679 4.77914 9.12877 4.44515L9.36019 2.95831Z',
  'M7.64063 2.95831C7.53937 2.30777 6.92435 1.85263 6.30144 2.06579C5.67853 2.27895 5.4713 3.01548 5.78983 3.59166L6.51787 4.90856C6.6814 5.20437 7.05295 5.30585 7.37275 5.19641C7.69255 5.08697 7.92403 4.77914 7.87205 4.44515L7.64063 2.95831Z',
  'M4.53769 4.53411C4.07215 4.06858 3.30704 4.06391 2.92983 4.6035C2.55262 5.1431 2.81981 5.86006 3.41692 6.13737L4.78167 6.7712C5.08823 6.91357 5.44809 6.77631 5.64175 6.49928C5.83541 6.22225 5.84071 5.83714 5.6017 5.59813L4.53769 4.53411Z',
  'M2.97745 7.5424C2.32874 7.43003 1.70063 7.86696 1.70313 8.52532C1.70563 9.18369 2.33703 9.61583 2.98487 9.49855L4.46555 9.23048C4.79815 9.17026 5.01324 8.85077 5.01196 8.51276C5.01067 8.17476 4.79316 7.8569 4.46011 7.79922L2.97745 7.5424Z',
] as const

/** How much of the text colour each dot keeps, in even steps from 100% to 0%. */
const MIX = DOTS.map((_, i) => +(100 - (i * 100) / (DOTS.length - 1)).toFixed(2))

function DualSpinner({ className = '' }: { className?: string }): ReactNode {
  return (
    <svg
      viewBox="0 0 17 17"
      aria-hidden="true"
      className={`shrink-0 animate-spin-slow ${className}`}
      data-spinner
    >
      {DOTS.map((d, i) => (
        <path
          key={d}
          d={d}
          className="fill-[color-mix(in_oklab,currentColor_var(--dot-mix),var(--color-text-tertiary))]"
          style={{ '--dot-mix': `${MIX[i]}%` } as CSSProperties}
        />
      ))}
    </svg>
  )
}

export { DualSpinner }
