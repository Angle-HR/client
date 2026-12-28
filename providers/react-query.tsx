'use client'

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { useState } from 'react'

import { reportError } from '@/lib/error-reporting'

function QueryProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // A page shows these as "couldn't load", so a fault in reading an answer would go unnoticed.
        // Failed requests are left out by reportError.
        queryCache: new QueryCache({ onError: (error) => void reportError(error) }),
        mutationCache: new MutationCache({ onError: (error) => void reportError(error) }),
        defaultOptions: {
          queries: { staleTime: 60 * 1000, retry: false },
          mutations: { retry: false },
        },
      }),
  )

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* Its round button covers the page's own buttons, so it is off unless asked for. */}
      {process.env.NODE_ENV === 'development' &&
      process.env.NEXT_PUBLIC_QUERY_DEVTOOLS === 'true' ? (
        <ReactQueryDevtools initialIsOpen={false} />
      ) : null}
    </QueryClientProvider>
  )
}

export { QueryProvider }
