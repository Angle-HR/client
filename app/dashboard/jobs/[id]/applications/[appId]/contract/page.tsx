'use client'

import { useParams } from 'next/navigation'

import { ContractEditor } from '@/components/contracts/contract-editor'
import { fromShortId } from '@/lib/short-id'

/** A candidate's contract, to write, send and follow. */
export default function ContractPage() {
  const { id, appId } = useParams<{ id: string; appId: string }>()
  return <ContractEditor jobId={fromShortId(id)} appId={fromShortId(appId)} />
}
