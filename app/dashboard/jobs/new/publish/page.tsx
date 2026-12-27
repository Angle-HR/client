'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useMemo, useState } from 'react'

import { ComplianceGates } from '@/components/jobs/create/compliance-gates'
import { JobFlowHeader } from '@/components/jobs/create/job-flow-header'
import { JobPublishedModal } from '@/components/jobs/create/job-published-modal'
import { PublishStep } from '@/components/jobs/create/publish-step'
import { CENTRED_STEP } from '@/components/jobs/create/step-layout'
import { JobToast } from '@/components/jobs/job-toast'
import { apiMessage } from '@/lib/jobs/api'
import { previewJobFrom } from '@/lib/jobs/application-preview'
import { linkedInPost } from '@/lib/jobs/linkedin-post'
import { canPublish, complianceView } from '@/lib/jobs/publish-step'
import { useConfirmGate } from '@/lib/mutations'
import {
  useComplianceGates,
  useHiringMe,
  useJob,
  useKyb,
  usePublishCheck,
  useShareKit,
} from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'
import { idFromAddress, toShortId } from '@/lib/short-id'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { ApiGate, ApiShareKit } from '@/lib/compliance/api-types'

/**
 * The "Publish" step of job creation. Figma: "Publish Job" 9270:377288, with
 * the "Job published" modal 9270:377374.
 *
 * `?job=<id>` is the job being published. Publishing is the API's publish
 * call; a blocked job is refused and the check is read again to show why.
 */

const NO_GATES: ApiGate[] = []

/** Sharp enough to print. */
const QR_CODE_SIZE = 1024

/** The job's link as LinkedIn's own share link carries it (`?src=linkedin`), so its applicants are counted. */
function linkedInUrl(kit: ApiShareKit): string {
  const share = kit.links?.find((link) => link.channel === 'linkedin')?.url
  const tracked = share && URL.canParse(share) ? new URL(share).searchParams.get('url') : null
  return tracked ?? kit.job_url ?? ''
}

function PublishPage() {
  const router = useRouter()
  const params = useSearchParams()
  const queryClient = useQueryClient()
  const jobId = idFromAddress(params.get('job'))
  const backHref = jobId
    ? `/dashboard/jobs/new/permissions?job=${toShortId(jobId)}`
    : '/dashboard/jobs/new/permissions'

  const job = useJob(jobId).data
  const checkQuery = usePublishCheck(jobId)
  const check = checkQuery.data
  const gates = useComplianceGates(jobId).data ?? NO_GATES
  const confirmGate = useConfirmGate(jobId ?? '')
  const individual = useKyb().data?.kind === 'individual'
  const view = useMemo(() => complianceView(check, individual), [check, individual])
  const publishable = Boolean(jobId) && canPublish(view)
  const jobTitle = job?.title?.trim() || 'Untitled job'

  // Local choices for the publishing settings: the API has no field for them yet.
  const [indexing, setIndexing] = useState(true)
  const [autoPublish, setAutoPublish] = useState(false)
  const [publishing, setPublishing] = useState(false)
  // The title of the job that was just published; null while the modal is closed.
  const [published, setPublished] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [postCopied, setPostCopied] = useState(false)
  const [qrCode, setQrCode] = useState<string | null>(null)
  const companyName = useHiringMe().data?.company_name ?? ''
  // The share kit exists only once the job is live, so it is asked for after publishing.
  const shareKitQuery = useShareKit(published === null ? null : jobId)
  const shareKit = shareKitQuery.data
  const publicUrl = shareKit?.job_url || null
  const [toast, setToast] = useState<JobToastState | null>(null)

  async function publish() {
    if (!jobId || publishing || !publishable) return
    setPublishing(true)
    try {
      // Read the revision again: the steps before this one saved the job after the cached copy was taken.
      const fresh = await requests.getJob(jobId)
      await requests.publishJob(jobId, fresh.revision)
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
      await queryClient.invalidateQueries({ queryKey: queryKeys.job(jobId) })
      await queryClient.invalidateQueries({ queryKey: queryKeys.publishCheck(jobId) })
      setCopied(false)
      setPostCopied(false)
      setQrCode(null)
      setPublished(jobTitle)
    } catch (error) {
      setToast({ id: Date.now(), kind: 'error', message: apiMessage(error) })
      // The refused publish left the job as it was: read the check again so the status shows why.
      await queryClient.invalidateQueries({ queryKey: queryKeys.publishCheck(jobId) })
    } finally {
      setPublishing(false)
    }
  }

  async function copyUrl() {
    if (!publicUrl) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
    } catch (error) {
      setToast({ id: Date.now(), kind: 'error', message: apiMessage(error) })
    }
  }

  async function copyPost() {
    if (!job || !shareKit?.job_url) return
    try {
      await navigator.clipboard.writeText(
        linkedInPost(previewJobFrom(job, companyName), linkedInUrl(shareKit)),
      )
      setPostCopied(true)
    } catch (error) {
      setToast({ id: Date.now(), kind: 'error', message: apiMessage(error) })
    }
  }

  async function generateQrCode() {
    if (!publicUrl) return
    try {
      // Loaded on the click: few people need it, and it is only used here.
      const { default: QRCode } = await import('qrcode')
      setQrCode(await QRCode.toDataURL(publicUrl, { margin: 2, width: QR_CODE_SIZE }))
    } catch {
      setToast({ id: Date.now(), kind: 'error', message: 'Couldn’t generate the QR code' })
    }
  }

  function downloadQrCode() {
    if (!qrCode) return
    const link = document.createElement('a')
    link.href = qrCode
    link.download = `${jobTitle.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}-QR-code.png`
    link.click()
  }

  /** The job as candidates see it, in a new tab, so the sharing here stays open. */
  function viewJob() {
    if (publicUrl) window.open(publicUrl, '_blank', 'noopener')
    else leave()
  }

  // Done and the close button leave for the job list.
  function leave() {
    router.push('/dashboard/jobs')
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Save as draft leaves the flow for the job list, as on the earlier steps. */}
      <JobFlowHeader
        current="Publish"
        mode="create"
        jobId={jobId}
        onSave={() => router.push('/dashboard/jobs?saved=draft')}
      />

      {/* `relative` makes this scroll area the box absolutely placed things
          inside it are measured from, so nothing in the step can poke out
          below it and make the dashboard card scroll as well. */}
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        {/* A 560px column inside 40px padding, as 9270:377288 lays it out. It
            starts at the same edge as the first two steps, though nothing sits
            beside it, so the page doesn't shift from one step to the next. */}
        <div className={`w-[40rem] max-w-full p-40 ${CENTRED_STEP}`}>
          <PublishStep
            backHref={backHref}
            view={view}
            // While it runs again after a failure, it's loading, not still failed.
            checking={
              !jobId || check
                ? undefined
                : checkQuery.isError && !checkQuery.isFetching
                  ? 'failed'
                  : 'loading'
            }
            onRetryCheck={() => void checkQuery.refetch()}
            gates={
              <ComplianceGates
                gates={gates}
                saving={confirmGate.isPending}
                onChange={(gate, confirmed) =>
                  confirmGate.mutate(
                    { gateId: gate.id ?? '', confirmed, revision: job?.revision },
                    {
                      onError: (error) =>
                        setToast({ id: Date.now(), kind: 'error', message: apiMessage(error) }),
                    },
                  )
                }
              />
            }
            publishDisabled={!publishable || publishing}
            indexing={indexing}
            onIndexingChange={setIndexing}
            autoPublish={autoPublish}
            onAutoPublishChange={setAutoPublish}
            onPublish={() => void publish()}
          />
        </div>
      </div>

      <JobPublishedModal
        open={published !== null}
        jobTitle={published ?? ''}
        url={publicUrl}
        urlFailed={shareKitQuery.isError && !shareKitQuery.isFetching}
        onRetryUrl={() => void shareKitQuery.refetch()}
        copied={copied}
        onCopy={() => void copyUrl()}
        postCopied={postCopied}
        onCopyPost={() => void copyPost()}
        qrCode={qrCode}
        onGenerateQrCode={() => void generateQrCode()}
        onDownloadQrCode={downloadQrCode}
        onDone={leave}
        onViewJob={viewJob}
        onClose={leave}
      />

      <JobToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}

/** `useSearchParams` needs a Suspense boundary to keep the route statically renderable. */
function PublishRoute() {
  return (
    <Suspense fallback={null}>
      <PublishPage />
    </Suspense>
  )
}

export default PublishRoute
