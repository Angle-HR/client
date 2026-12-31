import { ContractPreview } from '@/components/contracts/contract-preview'
import { fromShortId } from '@/lib/short-id'

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Contract preview',
  robots: { index: false, follow: false },
}

/** Outside the dashboard's folder, so it opens without the sidebar. The API still asks for a sign-in. */
export default async function ContractPreviewPage({
  params,
}: {
  params: Promise<{ jobId: string; appId: string }>
}): Promise<React.ReactElement> {
  const { jobId, appId } = await params
  return <ContractPreview jobId={fromShortId(jobId)} appId={fromShortId(appId)} />
}
