import { GoogleAnalytics } from '@next/third-parties/google'
import { Inter, Fira_Code } from 'next/font/google'

import { THEME_INIT_SCRIPT } from '@/lib/theme'
import { Providers } from '@/providers'

import type { Metadata } from 'next'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  // No `weight`: the variable font, so Figma's in-between weights (450, 550)
  // render as drawn instead of snapping to 500 or 600.
  // Not --font-sans: typography.css sets that on :root, which would replace
  // this list and drop next/font's size-matched "Inter Fallback". The tokens
  // read these instead.
  variable: '--font-inter',
  display: 'swap',
})

const firaCode = Fira_Code({
  subsets: ['latin'],
  weight: ['400', '500'],
  // Not read by the tokens: next/font's stand-in for Fira Code is Arial, which
  // isn't monospaced, so code would rewrap when Fira Code arrives.
  // typography.css names "Fira Code" and falls back to the system monospace
  // font, which has the same character width.
  variable: '--font-fira-code',
  display: 'swap',
  // Only code samples use it, so it loads when one is on the page, not on sign-in.
  preload: false,
})

export const metadata: Metadata = {
  title: 'OpenHR',
  description:
    'Open HR lets you create jobs, track applications, and manage your team. Built so any founder or small team can start hiring in minutes, with zero delay.',
  icons: {
    icon: [
      { url: '/favicon-light.png', media: '(prefers-color-scheme: light)' },
      { url: '/favicon-dark.png', media: '(prefers-color-scheme: dark)' },
    ],
    shortcut: '/favicon-dark.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>): React.ReactElement {
  const gaId = process.env.NEXT_PUBLIC_GA_ID
  return (
    <html lang="en" className={`${inter.variable} ${firaCode.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
        {gaId && <GoogleAnalytics gaId={gaId} />}
      </body>
    </html>
  )
}
