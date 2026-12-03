'use client'

import { useState } from 'react'

import { LocationPinIcon } from '@/components/auth/account-type-icons'
import { AddressSearchField } from '@/components/auth/address-search-field'
import {
  AddressVerificationModal,
  type AddressChoice,
} from '@/components/auth/address-verification-modal'
import { ArrowRightIcon } from '@/components/auth/icons'
import { BannerSmall, FlowButton, TextButton, TextInput } from '@/components/ui'

import type {
  IdentificationField,
  ProductAddressSuggestion,
  ProductIdentification,
} from '@/lib/types'

/** Address parts, however they were arrived at. */
interface AddressParts {
  line_1?: string
  line_2?: string
  city?: string
  state_or_county?: string
  post_code?: string
  formatted_address?: string
  place_id?: string
}

interface IdentificationAddressValues {
  identification: ProductIdentification
  entryMode: 'search' | 'manual'
  address: AddressParts
}

interface StepIdentificationAddressProps {
  /** Identification inputs for the country picked on the profile step. */
  fields: IdentificationField[]
  fieldsLoading?: boolean
  submitting?: boolean
  formError?: string
  onSearchAddress: (query: string) => Promise<ProductAddressSuggestion[]>
  /**
   * Turn a picked suggestion into a full address. Suggestions carry only an id
   * and display text, so the structured parts need a second lookup.
   */
  onResolveSuggestion: (suggestion: ProductAddressSuggestion) => Promise<AddressParts | null>
  /**
   * Verify an address. Resolves to the verified address when it differs from
   * what was entered (so it can be offered back), `null` when it matched, or
   * throws nothing — a verifier that cannot judge resolves to 'not_verifiable'.
   */
  onVerifyAddress: (
    parts: AddressParts,
    entryMode: 'search' | 'manual',
  ) => Promise<{ status: 'verified'; suggested?: string } | { status: 'not_verifiable' }>
  onContinue: (values: IdentificationAddressValues) => void | Promise<void>
  onBack: () => void
  /**
   * What was saved last time, shown again when someone comes back to this step
   * (Back from the next one). Read once, when the step mounts.
   */
  initialValues?: Partial<IdentificationAddressValues>
}

/** "Registration Number" -> "registration number"; acronyms such as "TIN" are kept. */
function fieldNoun(label: string): string {
  return label
    .trim()
    .split(/\s+/)
    .map((word) => (/[A-Z]{2,}/.test(word) ? word : word.toLowerCase()))
    .join(' ')
}

/** Always built from the individual fields — used when the person typed them. */
function composeAddress(parts: AddressParts): string {
  return [parts.line_1, parts.line_2, parts.state_or_county, parts.city, parts.post_code]
    .filter(Boolean)
    .join(', ')
}

/** Prefers an address the API already formatted, e.g. a picked suggestion. */
function joinAddress(parts: AddressParts): string {
  return parts.formatted_address || composeAddress(parts)
}

function StepIdentificationAddress({
  fields,
  fieldsLoading = false,
  submitting = false,
  formError,
  onSearchAddress,
  onResolveSuggestion,
  onVerifyAddress,
  onContinue,
  onBack,
  initialValues,
}: StepIdentificationAddressProps) {
  const savedAddress = initialValues?.address
  const savedManual = initialValues?.entryMode === 'manual'
  const [identification, setIdentification] = useState<ProductIdentification>(
    () => initialValues?.identification ?? {},
  )
  const [identificationErrors, setIdentificationErrors] = useState<Record<string, string>>({})

  const [manual, setManual] = useState(savedManual)
  const [query, setQuery] = useState(() =>
    !savedManual && savedAddress ? joinAddress(savedAddress) : '',
  )
  // A saved search address counts as picked, so Continue sends the same parts.
  const [picked, setPicked] = useState<AddressParts | null>(() =>
    !savedManual && savedAddress ? savedAddress : null,
  )
  const [addressError, setAddressError] = useState<string>()

  const [manualParts, setManualParts] = useState<AddressParts>(() =>
    savedManual && savedAddress ? savedAddress : {},
  )
  const [verifying, setVerifying] = useState(false)

  /** Set once verification returns something different from what was entered. */
  const [pendingSuggestion, setPendingSuggestion] = useState<{
    entered: AddressParts
    suggested: string
  } | null>(null)

  /**
   * Validates against the pattern the API supplied for this country. Nothing
   * about a format is known here, which is the point: a new market ships without
   * touching this file.
   */
  function validateIdentification(): boolean {
    const next: Record<string, string> = {}
    for (const field of fields) {
      const trimmed = (identification[field.key] ?? '').trim()
      const stripped = trimmed.replace(/\s/g, '')

      if (field.required && !stripped) {
        next[field.key] = `Enter a valid ${fieldNoun(field.label)}.`
        continue
      }
      if (!stripped || !field.pattern) continue

      // Tested both as typed and with spaces removed, because a country's
      // pattern may or may not include them — Nigeria's RC number is written
      // "RC 1234567" but is just as valid without the space. Checking only the
      // stripped form would reject every value for a pattern that expects one.
      let matches: boolean
      try {
        const expression = new RegExp(field.pattern)
        matches = expression.test(stripped) || expression.test(trimmed)
      } catch {
        // A pattern we cannot compile is the API's problem, not the user's —
        // let the value through and let the server reject it.
        matches = true
      }

      if (!matches) {
        // The format hint is already shown as helper text; the error stays short.
        next[field.key] = `Enter a valid ${fieldNoun(field.label)}.`
      }
    }
    setIdentificationErrors(next)
    return Object.keys(next).length === 0
  }

  async function verifyThenContinue(parts: AddressParts, entryMode: 'search' | 'manual') {
    setVerifying(true)
    const result = await onVerifyAddress(parts, entryMode)
    setVerifying(false)

    if (result.status === 'not_verifiable') {
      // The verifier could not judge it, so hand over to manual entry.
      setAddressError("We couldn't verify your address. Please enter it manually.")
      setManual(true)
      // Carry the parts across but drop the formatted/place values: they belong
      // to the rejected attempt, and keeping them would be re-sent verbatim
      // instead of what the person is about to type.
      setManualParts((previous) => ({
        ...previous,
        line_1: parts.line_1 ?? previous.line_1,
        line_2: parts.line_2 ?? previous.line_2,
        city: parts.city ?? previous.city,
        state_or_county: parts.state_or_county ?? previous.state_or_county,
        post_code: parts.post_code ?? previous.post_code,
      }))
      return
    }

    if (result.suggested && result.suggested !== joinAddress(parts)) {
      setPendingSuggestion({ entered: parts, suggested: result.suggested })
      return
    }

    await onContinue({ identification, entryMode, address: parts })
  }

  async function handleSubmit() {
    setAddressError(undefined)
    if (!validateIdentification()) return

    if (manual) {
      if (!manualParts.line_1?.trim()) {
        setAddressError('Enter a valid registered Business address')
        return
      }
      await verifyThenContinue(
        { ...manualParts, place_id: undefined, formatted_address: composeAddress(manualParts) },
        'manual',
      )
      return
    }

    // Typing an address without picking a suggestion is allowed: it still gets
    // verified, which is what surfaces "we couldn't verify this" for free text.
    const typed = query.trim()
    if (!picked && !typed) {
      setAddressError('Enter a valid registered Business address')
      return
    }
    await verifyThenContinue(picked ?? { line_1: typed, formatted_address: typed }, 'search')
  }

  const busy = submitting || verifying

  return (
    <div className="flex w-full flex-col gap-32">
      <header className="flex w-full flex-col gap-20">
        <h1 className="text-heading-4 leading-39.7 font-semibold text-text-primary">
          Make it Yours
        </h1>
        <p className="text-body-l leading-21 font-medium text-text-secondary">
          We&apos;ll use this to set up your workspace.
        </p>
      </header>

      <form
        className="flex w-full flex-col gap-24"
        onSubmit={(event) => {
          event.preventDefault()
          void handleSubmit()
        }}
      >
        <div className="flex flex-col gap-12">
          {fields.map((field) => (
            <TextInput
              key={field.key}
              label={field.label}
              size="md"
              autoComplete="off"
              placeholder={field.placeholder}
              helperText={identificationErrors[field.key] ? undefined : field.format_hint}
              errorText={identificationErrors[field.key]}
              value={identification[field.key] ?? ''}
              disabled={fieldsLoading}
              onChange={(event) => {
                setIdentification((previous) => ({
                  ...previous,
                  [field.key]: event.target.value,
                }))
                setIdentificationErrors((previous) => {
                  if (!previous[field.key]) return previous
                  const next = { ...previous }
                  delete next[field.key]
                  return next
                })
              }}
            />
          ))}

          {manual ? (
            <>
              <TextInput
                label="Address line 1"
                size="md"
                value={manualParts.line_1 ?? ''}
                errorText={addressError}
                onChange={(event) =>
                  setManualParts((previous) => ({ ...previous, line_1: event.target.value }))
                }
              />
              <TextInput
                label="Address line 2"
                size="md"
                value={manualParts.line_2 ?? ''}
                onChange={(event) =>
                  setManualParts((previous) => ({ ...previous, line_2: event.target.value }))
                }
              />
              <TextInput
                label="State/ County"
                size="md"
                value={manualParts.state_or_county ?? ''}
                onChange={(event) =>
                  setManualParts((previous) => ({
                    ...previous,
                    state_or_county: event.target.value,
                  }))
                }
              />
              <div className="grid grid-cols-2 items-start gap-12">
                <div className="min-w-0">
                  <TextInput
                    label="City"
                    size="md"
                    value={manualParts.city ?? ''}
                    onChange={(event) =>
                      setManualParts((previous) => ({ ...previous, city: event.target.value }))
                    }
                  />
                </div>
                <div className="min-w-0">
                  <TextInput
                    label="Post/Zip Code"
                    size="md"
                    value={manualParts.post_code ?? ''}
                    onChange={(event) =>
                      setManualParts((previous) => ({ ...previous, post_code: event.target.value }))
                    }
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <AddressSearchField
                label="Business Registered Address"
                value={query}
                errorText={addressError}
                onChange={(next) => {
                  setQuery(next)
                  setPicked(null)
                  setAddressError(undefined)
                }}
                onSearch={onSearchAddress}
                onSelect={(suggestion) => {
                  setQuery(suggestion.description || suggestion.formatted_address || '')
                  // Optimistic: the display text stands in until the structured
                  // address arrives, so the field never looks empty.
                  setPicked({
                    place_id: suggestion.place_id,
                    formatted_address: suggestion.description,
                  })
                  void onResolveSuggestion(suggestion).then((resolved) => {
                    if (resolved) setPicked(resolved)
                  })
                }}
              />
              <TextButton
                type="button"
                size="md"
                className="w-fit"
                onClick={() => {
                  setManual(true)
                  setAddressError(undefined)
                }}
              >
                <span className="flex items-center gap-4">
                  <LocationPinIcon />
                  Enter address manually
                </span>
              </TextButton>
            </>
          )}
        </div>

        {formError ? (
          <BannerSmall state="error" outline={false} showCloseButton={false}>
            {formError}
          </BannerSmall>
        ) : null}

        <div className="flex flex-col gap-8">
          <FlowButton
            type="submit"
            variant="primary"
            size="md"
            className="w-full"
            disabled={busy || fieldsLoading}
            iconSuffix={<ArrowRightIcon />}
          >
            {verifying ? 'Checking address...' : manual ? 'Confirm address' : 'Continue'}
          </FlowButton>
          <FlowButton
            type="button"
            variant="tertiary"
            size="md"
            className="w-full"
            onClick={onBack}
          >
            Back
          </FlowButton>
        </div>
      </form>

      {pendingSuggestion ? (
        <SuggestionGate
          entered={joinAddress(pendingSuggestion.entered)}
          suggested={pendingSuggestion.suggested}
          saving={submitting}
          onDismiss={() => setPendingSuggestion(null)}
          onSave={async (choice) => {
            const parts =
              choice === 'suggested'
                ? { ...pendingSuggestion.entered, formatted_address: pendingSuggestion.suggested }
                : pendingSuggestion.entered
            setPendingSuggestion(null)
            await onContinue({
              identification,
              entryMode: manual ? 'manual' : 'search',
              address: parts,
            })
          }}
        />
      ) : null}
    </div>
  )
}

/** Holds the modal's radio choice so the step itself stays free of it. */
function SuggestionGate({
  entered,
  suggested,
  saving,
  onDismiss,
  onSave,
}: {
  entered: string
  suggested: string
  saving?: boolean
  onDismiss: () => void
  onSave: (choice: AddressChoice) => void | Promise<void>
}) {
  const [choice, setChoice] = useState<AddressChoice>('suggested')

  return (
    <AddressVerificationModal
      entered={entered}
      suggested={suggested}
      choice={choice}
      saving={saving}
      onChoiceChange={setChoice}
      onSave={() => void onSave(choice)}
      onClose={onDismiss}
    />
  )
}

export { StepIdentificationAddress }
export type { AddressParts, IdentificationAddressValues }
