import { withdrawalNote } from '@/lib/applications/move-checks'
import { requests } from '@/lib/requests'

import type { Contract, ContractRef } from './contract'
import type { MessageBody } from '@/lib/applications/communications'

interface Withdrawal {
  reason: string
  note: string
  email: MessageBody
}

/**
 * Withdraws the contract, then writes to the candidate and keeps the reason as
 * a note for the team. `missed` says what of that second part didn't go through.
 */
async function withdrawAndTell(
  ref: ContractRef,
  { reason, note, email }: Withdrawal,
): Promise<{ contract: Contract; missed: string }> {
  const contract = await requests.withdrawContract(ref, { reason, note: note.trim() })
  const [told, noted] = await Promise.allSettled([
    requests.sendApplicationEmail(ref.jobId, ref.appId, email),
    requests.addApplicationNote(ref.jobId, ref.appId, {
      body: withdrawalNote(reason, note),
      visibility: 'everyone',
      mentions: [],
      attachmentIds: [],
      full: false,
    }),
  ])
  const missed = [
    told.status === 'rejected' ? 'the email wasn’t sent' : '',
    noted.status === 'rejected' ? 'the reason wasn’t saved' : '',
  ]
  return { contract, missed: missed.filter(Boolean).join(' and ') }
}

/** What the toast says of it. */
function withdrawnToast(missed: string): { kind: 'done' | 'error'; message: string } {
  return missed
    ? { kind: 'error', message: `Contract withdrawn, but ${missed}` }
    : { kind: 'done', message: 'Contract withdrawn' }
}

export { withdrawAndTell, withdrawnToast }
export type { Withdrawal }
