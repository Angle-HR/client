'use client'

import { type ReactElement } from 'react'

import { DownloadSigned, FinishedPage, SigningPage } from '@/components/contracts/signing-page'
import { PublicQuery } from '@/components/public-query'
import { usePublicOffer } from '@/lib/queries'

import type { PublicOffer } from '@/lib/applications/offers'

/** The offer a candidate was sent, or a contract a colleague was asked to sign: read, then signed or declined. */
function PublicOfferPage({ token }: { token: string }): ReactElement {
  const query = usePublicOffer(token)
  return (
    <PublicQuery
      query={query}
      noun="offer"
      className="mx-auto w-full max-w-[720px] px-[16px] py-[32px]"
      // Unknown, ended and withdrawn links all answer the same, so one message covers them.
      missing={{
        title: 'This link is not available',
        detail:
          'It may have ended, been replaced by a newer offer, or been withdrawn. If you were expecting an offer, reply to the email you received and the team will help.',
      }}
    >
      {(offer) =>
        offer.canRespond ? (
          <SigningPage token={token} offer={offer} />
        ) : (
          <Outcome token={token} offer={offer} />
        )
      }
    </PublicQuery>
  )
}

/** What to say once it can't be answered any more. Figma has the signed one (11311:258828). */
function Outcome({ token, offer }: { token: string; offer: PublicOffer }): ReactElement {
  const company = offer.company || 'the company'
  if (offer.status === 'signed') {
    const first = offer.signerName.split(' ')[0] || offer.signedName.split(' ')[0]
    const title = first ? `You’re all set, ${first}` : 'You’re all set'
    return offer.party === 'company' ? (
      <FinishedPage
        picture
        title={title}
        text={`Your signature is on ${offer.names.candidate || 'the candidate'}’s contract.`}
      />
    ) : (
      <FinishedPage
        picture
        title={title}
        text={`Your signed copy has been sent to ${company} and we’ve emailed you a copy.`}
        action={offer.hasDocument ? <DownloadSigned token={token} /> : undefined}
      />
    )
  }
  if (offer.status === 'declined')
    return <FinishedPage title="You declined this offer." text={`We’ve told ${company}.`} />
  if (offer.status === 'expired')
    return (
      <FinishedPage title="This offer has expired" text="Contact the team if you still want it." />
    )
  return (
    <FinishedPage
      title="This offer can’t be answered"
      text="Reply to the email you received and the team will help."
    />
  )
}

export { PublicOfferPage }
