'use client'

import { QueryProvider } from './react-query'
import { SessionWatcher } from './session'
import { ThemeProvider } from './theme'

function Providers({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <ThemeProvider>
      <QueryProvider>
        <SessionWatcher />
        {children}
      </QueryProvider>
    </ThemeProvider>
  )
}

export { Providers }
