'use client'

import { type ReactElement } from 'react'

import { AnswerField } from '@/components/contracts/answer-field'
import { ContractDocumentView } from '@/components/contracts/contract-document'
import { ScaledPage } from '@/components/contracts/scaled-page'
import { SigningFrame } from '@/components/contracts/signing-page'
import { PublicQuery } from '@/components/public-query'
import { Tag } from '@/components/ui'
import { companySigner, currentContract } from '@/lib/contracts/contract'
import { useApplication, useContracts, useHiringMe, usePeople } from '@/lib/queries'

/** The contract as the candidate will see it, before it goes (Figma 11311:258423). Nothing on it can be filled in. */
function ContractPreview({ jobId, appId }: { jobId: string; appId: string }): ReactElement {
  const contracts = useContracts(jobId, appId)
  const application = useApplication(jobId, appId)
  const me = useHiringMe()
  const people = usePeople()
  return (
    <PublicQuery
      query={contracts}
      noun="contract"
      className="mx-auto w-full max-w-[720px] px-[16px] py-[32px]"
      missing={{ title: 'There is no contract yet', detail: 'Go back and set it up first.' }}
    >
      {(all) => {
        const contract = currentContract(all)
        const document = contract?.document
        if (!contract || !document)
          return (
            <p className="mx-auto w-full max-w-[720px] px-[16px] py-[32px] text-text-primary">
              There is nothing to preview yet. Go back and set the contract up first.
            </p>
          )
        const signer = companySigner(contract)
        return (
          <SigningFrame
            jobTitle={contract.details.jobTitle}
            chip={
              <>
                <span aria-hidden="true" className="text-caption-m text-text-tertiary">
                  ⋅
                </span>
                <Tag label="Preview" color="aqua" size="sm" />
              </>
            }
          >
            <ScaledPage>
              <div inert>
                <ContractDocumentView
                  document={document}
                  title={contract.name}
                  renderField={(field) => {
                    const theirs = field.party === 'candidate'
                    return (
                      <AnswerField
                        key={field.id}
                        field={field}
                        value={theirs ? '' : (signer?.values[field.id] ?? '')}
                        names={{
                          candidate: application.data?.name ?? '',
                          company:
                            signer?.name ??
                            people.data?.find((person) => person.id === me.data?.user_id)?.name ??
                            '',
                        }}
                        company={me.data?.company_name ?? ''}
                        signedOn={theirs ? new Date().toISOString() : (signer?.signedAt ?? '')}
                        onChange={theirs ? () => undefined : undefined}
                        onSign={theirs ? () => undefined : undefined}
                      />
                    )
                  }}
                />
              </div>
            </ScaledPage>
          </SigningFrame>
        )
      }}
    </PublicQuery>
  )
}

export { ContractPreview }
