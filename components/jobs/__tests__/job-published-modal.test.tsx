import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import PublishRoute from '@/app/dashboard/jobs/new/publish/page'
import { requests } from '@/lib/requests'

const JOB = '0795cc2f-1091-4e27-8e7a-f3be05aec899'
const LINK = 'https://tryopenhr.com/j/abc'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/new/publish',
  useSearchParams: () => new URLSearchParams(`job=${JOB}`),
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function publish(firstFails = false) {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
  vi.spyOn(requests, 'getJob').mockResolvedValue({ id: JOB, title: 'Lead Designer', revision: 1 })
  vi.spyOn(requests, 'getPublishCheck').mockResolvedValue({ blocking: [], warnings: [] })
  vi.spyOn(requests, 'publishJob').mockResolvedValue(undefined as never)
  const shareKit = vi.spyOn(requests, 'getShareKit')
  if (firstFails) shareKit.mockRejectedValueOnce(new Error('down'))
  shareKit.mockResolvedValue({
    job_url: LINK,
    links: [
      {
        channel: 'linkedin',
        url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${LINK}?src=linkedin`)}`,
      },
    ],
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PublishRoute />
    </QueryClientProvider>,
  )
  const button = await screen.findByRole('button', { name: 'Publish job' })
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
  const dialog = within(await screen.findByRole('dialog', { name: 'Job published' }))
  if (!firstFails) await dialog.findByText(LINK)
  return { dialog, writeText }
}

describe('Job published (Figma 9270:377374, 9270:377437)', () => {
  it('copies the link and the LinkedIn post, each button then reading Copied', async () => {
    const { dialog, writeText } = await publish()
    fireEvent.click(dialog.getByRole('button', { name: 'Copy' }))
    await waitFor(() => expect(dialog.getAllByRole('button', { name: 'Copied' })).toHaveLength(1))
    expect(writeText).toHaveBeenLastCalledWith(LINK)

    fireEvent.click(dialog.getByRole('button', { name: 'Copy for LinkedIn' }))
    await waitFor(() => expect(dialog.getAllByRole('button', { name: 'Copied' })).toHaveLength(2))
    expect(writeText.mock.lastCall![0]).toMatch(/hiring: Lead Designer/)
    expect(writeText.mock.lastCall![0]).toContain(`Apply here: ${LINK}?src=linkedin`)
  })

  it('not in Figma: Generate shows the QR code, which can then be downloaded', async () => {
    const { dialog } = await publish()
    fireEvent.click(dialog.getByRole('button', { name: 'Generate' }))
    const code = await dialog.findByRole('img', { name: 'QR code for Lead Designer' })
    expect(code.getAttribute('src')).toMatch(/^data:image\/png/)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('Lead-Designer-QR-code.png')
    })
    fireEvent.click(dialog.getByRole('button', { name: 'Download' }))
    expect(click).toHaveBeenCalledOnce()
  })

  it('not in Figma: says when the link failed to load, and tries again', async () => {
    const { dialog } = await publish(true)
    await dialog.findByText('The job’s link couldn’t be loaded')
    expect(dialog.getByRole('button', { name: 'Generate' })).toBeDisabled()
    fireEvent.click(dialog.getByRole('button', { name: 'Try again' }))
    await dialog.findByText(LINK)
    expect(dialog.getByRole('button', { name: 'Copy' })).toBeEnabled()
    expect(dialog.getByRole('button', { name: 'Generate' })).toBeEnabled()
  })

  it('opens the live job in a new tab', async () => {
    const { dialog } = await publish()
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    fireEvent.click(dialog.getByRole('button', { name: 'View job' }))
    expect(open).toHaveBeenCalledWith(LINK, '_blank', 'noopener')
  })
})
