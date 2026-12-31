import type { Contract } from './contract'

/** The line across the top of the contract page: Figma's states, 11311:257209 on. */

type BannerAction = 'remind' | 'undo-changes' | 'resend' | 'fix-email' | 'onboard' | 'download'

interface ContractBanner {
  text: string
  icon?: string
  /** Which of the table's colours it takes. */
  tone: 'plain' | 'paused' | 'open' | 'pin' | 'draft'
  /** Figma has the words darker while the team is still signing. */
  strong?: boolean
  actions: ReadonlyArray<{ key: BannerAction; label: string }>
}

const PLAIN: Pick<ContractBanner, 'tone' | 'actions'> = { tone: 'plain', actions: [] }

const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

const longDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** `2h ago`, as Figma has it; days once it's over one. */
function ago(iso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`
  return `${Math.floor(minutes / 1440)}d ago`
}

function signedCount(contract: Contract): number {
  return contract.signers.filter((signer) => signer.status === 'signed').length
}

function allSigned(contract: Contract): boolean {
  return contract.signers.length > 0 && signedCount(contract) === contract.signers.length
}

/**
 * Figma says "her signature" of Sofia; nobody's pronouns are known, so it's
 * "their" here. `draftReopened` is a draft from an earlier visit, which the dev
 * note (11311:255608) gives its own words.
 */
function contractBanner(
  contract: Contract,
  firstName: string,
  { now, draftReopened = false }: { now: number; draftReopened?: boolean },
): ContractBanner | null {
  if (!contract.document) return null
  switch (contract.status) {
    case 'failed':
      return {
        text: `Couldn’t deliver to ${contract.sentTo}`,
        icon: 'envelope-outline',
        tone: 'pin',
        actions: [{ key: 'fix-email', label: 'Check and resend email' }],
      }
    case 'withdrawn':
      return {
        ...PLAIN,
        text: `You withdrew this offer on ${longDate(contract.withdrawnAt)}`,
        icon: 'minus-circle-outline',
        tone: 'pin',
      }
    case 'declined':
      return {
        ...PLAIN,
        text: `${firstName} declined the offer · ${shortDate(contract.declinedAt)}`,
        icon: 'x-circle-outline',
        tone: 'pin',
      }
    case 'expired':
      return {
        text: `Offer expired on ${shortDate(contract.expiresAt)}`,
        icon: 'clock-outline',
        tone: 'pin',
        actions: [{ key: 'resend', label: 'Resend' }],
      }
    case 'signed':
      return allSigned(contract)
        ? {
            text: `Signed by all parties · ${shortDate(lastSigned(contract))}`,
            icon: 'signature-solid',
            tone: 'draft',
            actions: [{ key: 'download', label: 'Download' }],
          }
        : {
            text: `${firstName} has signed the contract`,
            icon: 'document-check-outline',
            tone: 'draft',
            actions: [{ key: 'onboard', label: 'Start onboarding' }],
          }
  }
  if (contract.edited) {
    return {
      text: 'You’ve edited this document since sending',
      icon: 'information-circle-outline',
      tone: 'paused',
      actions: [
        { key: 'undo-changes', label: 'Undo changes' },
        { key: 'resend', label: 'Resend' },
      ],
    }
  }
  if (contract.status === 'viewed') {
    return {
      ...PLAIN,
      text: `${firstName} opened the contract · ${ago(contract.viewedAt, now)}`,
      icon: 'eye-outline',
      tone: 'pin',
    }
  }
  if (contract.status === 'sent') {
    return {
      ...PLAIN,
      text: `Sent to ${firstName} on ${longDate(contract.sentAt)} · Waiting for their signature`,
    }
  }
  if (allSigned(contract)) {
    return {
      ...PLAIN,
      text: 'All team members have signed, send contract to candidate',
      icon: 'signature-solid',
      tone: 'open',
      strong: true,
    }
  }
  if (contract.signers.length > 0) {
    return {
      text: `Awaiting team signatures · ${signedCount(contract)} of ${contract.signers.length} signed`,
      icon: 'signature-solid',
      tone: 'paused',
      strong: true,
      actions: [{ key: 'remind', label: 'Send reminder' }],
    }
  }
  return {
    ...PLAIN,
    text: draftReopened
      ? 'This contract has not yet been sent.'
      : 'This contract hasn’t been sent yet.',
  }
}

function lastSigned(contract: Contract): string {
  return [contract.signedAt, ...contract.signers.map((signer) => signer.signedAt)].sort().at(-1)!
}

export { ago, allSigned, contractBanner, signedCount }
export type { BannerAction, ContractBanner }
