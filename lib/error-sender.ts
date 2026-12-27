import { BrowserClient, defaultStackParser, makeFetchTransport, Scope } from '@sentry/browser'

import { cleanReport } from './error-report'

interface ErrorContext {
  dsn: string
  /** The page the error happened on. */
  pathname: string
}

/**
 * The only file that loads the Sentry package. It is used without its integrations, which record
 * clicks, requests and page addresses.
 */
function sendError(error: Error, { dsn, pathname }: ErrorContext): void {
  const client = new BrowserClient({
    dsn,
    environment: process.env.NEXT_PUBLIC_ERROR_ENVIRONMENT || 'production',
    release: process.env.NEXT_PUBLIC_RELEASE || undefined,
    transport: makeFetchTransport,
    stackParser: defaultStackParser,
    integrations: [],
    // Tells the server not to keep the visitor's IP address either.
    dataCollection: { userInfo: false },
    sendClientReports: false,
    beforeSend: (event) => cleanReport(event, pathname),
  })
  const scope = new Scope()
  scope.setClient(client)
  client.init()
  scope.captureException(error)
}

export { sendError }
