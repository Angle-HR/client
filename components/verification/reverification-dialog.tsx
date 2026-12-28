'use client'

import { useState, type FormEvent, type ReactNode } from 'react'

import { AddressSearchField } from '@/components/auth/address-search-field'
import {
  BannerSmall,
  Button,
  InputSelection,
  ListItemLocation,
  MaskIcon,
  Modal,
  TextButton,
  TextInput,
} from '@/components/ui'
import { CountryFlag } from '@/components/ui/avatar/country-flag'
import { apiStatus, applyApiError, getFieldErrors } from '@/lib/api-error'
import { EMPLOYER_COUNTRIES } from '@/lib/employer-countries'
import { useSubmitKyb } from '@/lib/mutations'
import { addressLine, onTwoLines, sameAddress } from '@/lib/organization/verification'

import { useAddressLookup, type FoundAddress } from './use-address-lookup'

import type { ApiKybAddress, ApiKybState } from '@/lib/organization/api-types'
import type { SignupDetails, VerificationFormMode } from '@/lib/organization/verification'

// Word for word from Figma: the first errors (6106:107637), the address the
// check couldn't find (6106:108040), and the name card's reason, which the
// form shows when the registry still disagrees after another try.
const NUMBER_ERROR = 'Enter a valid identification number'
const ADDRESS_ERROR = 'Enter a valid registered Business address'
const UNVERIFIED_ADDRESS = 'We can’t verify your Address'
const NAME_ERROR = "Company name doesn't match registry record"

/**
 * Companies House numbers: 8 digits, or two letters and 6 digits. Other
 * countries' numbers are left to the server, which knows each one's form.
 */
const UK_NUMBER = /^(\d{8}|[A-Z]{2}\d{6})$/i

const COUNTRY_OPTIONS = EMPLOYER_COUNTRIES.map(({ code, name }) => ({
  value: code,
  label: name,
  icon: <CountryFlag code={code} name={name} decorative width={24} height={16} />,
}))

interface FormValues {
  legalName: string
  fullName: string
  country: string
  number: string
  /** What's in the search field. */
  query: string
  /** The suggestion picked for it, once Google has given its parts. */
  picked: FoundAddress | null
  manual: boolean
  parts: ApiKybAddress
}

interface FormErrors {
  name?: 'missing' | 'mismatch'
  /** Red with no message, as an empty name: Figma draws neither. */
  country?: boolean
  number?: string
  address?: 'missing' | 'unverified'
  /** Anything else that went wrong. Not in Figma. */
  other?: string
}

/** The address about to be sent, and Google's version of it. */
interface AddressChoice {
  entered: FoundAddress
  suggested: FoundAddress
  chosen: 'entered' | 'suggested'
}

interface ReverificationDialogProps {
  open: boolean
  mode: VerificationFormMode
  /** What the company gave at sign-up, for the fields Figma draws filled in. */
  signup: SignupDetails
  onClose: () => void
  /** The server took it: waiting for review, verified, or found inactive. */
  onDone: (state: ApiKybState) => void
  /** The check moved on elsewhere (another tab, a reviewer), so this form no longer applies. */
  onStale: () => void
}

function startingValues(mode: VerificationFormMode, signup: SignupDetails): FormValues {
  // Figma's Try Again has only the name; Update address has all but the address.
  const known = mode !== 'try-again'
  const first = mode === 'start' && signup.addressLine !== ''
  return {
    legalName: signup.legalName,
    fullName: known ? signup.fullName : '',
    country: known ? signup.country : '',
    number: known ? signup.number : '',
    query: first ? signup.addressLine : '',
    picked: first ? { line: signup.addressLine, address: signup.address } : null,
    manual: false,
    parts: {},
  }
}

/**
 * "Account Re-Verification" (6106:104715 onward): the company's details again,
 * then, when Google knows the address by another name, which one to send
 * (6106:109906). Everything goes to POST /organization/verification, which
 * takes a full resubmission after any failure but an inactive company.
 *
 * A Tier 1 country (the UK, Czechia, Finland) is checked at once, so the answer
 * can be another failure: the form then stays open with that field in red.
 *
 * Not in Figma: on phones the fields stack, and closing keeps what was typed
 * until the page is left.
 */
function ReverificationDialog({
  open,
  mode,
  signup,
  onClose,
  onDone,
  onStale,
}: ReverificationDialogProps): ReactNode {
  const submit = useSubmitKyb()
  // Only what was changed, so the sign-up answers can arrive after it opens.
  const [edits, setEdits] = useState<Partial<FormValues>>({})
  const values: FormValues = { ...startingValues(mode, signup), ...edits }
  const [errors, setErrors] = useState<FormErrors>({})
  const [choice, setChoice] = useState<AddressChoice | null>(null)
  const [checking, setChecking] = useState(false)
  /** An address Google didn't know. Sent as it is if they press Submit on it again. */
  const [insisted, setInsisted] = useState('')
  const lookup = useAddressLookup(values.country)
  const busy = checking || submit.isPending

  function edit(changes: Partial<FormValues>, clears: keyof FormErrors): void {
    setEdits((current) => ({ ...current, ...changes }))
    setErrors((current) => ({ ...current, [clears]: undefined, other: undefined }))
  }

  function editPart(changes: ApiKybAddress): void {
    edit({ parts: { ...values.parts, ...changes } }, 'address')
  }

  async function send(address: FoundAddress): Promise<void> {
    try {
      const state = await submit.mutateAsync({
        country_code: values.country,
        legal_name: values.legalName.trim(),
        registration_number: values.number.trim(),
        // "Legal Full Name" isn't sent: the API's request has no field for it yet.
        address: {
          ...address.address,
          line1: address.address.line1 || address.line,
          country: values.country,
        },
      })
      const failure = state.status === 'failed' ? state.failure_reason : undefined
      if (failure && failure !== 'inactive_entity') {
        setChoice(null)
        setErrors(
          failure === 'name_mismatch'
            ? { name: 'mismatch' }
            : failure === 'address_mismatch'
              ? { address: 'unverified' }
              : { number: NUMBER_ERROR },
        )
        return
      }
      setChoice(null)
      setEdits({})
      setErrors({})
      onDone(state)
    } catch (error) {
      const status = apiStatus(error)
      if (status === 403 || status === 409) {
        onStale()
        return
      }
      setChoice(null)
      const paths = getFieldErrors(error).map((field) => field.path)
      if (paths.length === 0) {
        setErrors({ other: applyApiError(error) })
        return
      }
      setErrors({
        name: paths.includes('legal_name') ? 'missing' : undefined,
        country: paths.includes('country_code'),
        number: paths.includes('registration_number') ? NUMBER_ERROR : undefined,
        address: paths.some((path) => path.startsWith('address')) ? 'missing' : undefined,
        other: paths.includes('country_code') ? applyApiError(error) : undefined,
      })
    }
  }

  async function handleContinue(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (busy) return

    const number = values.number.replace(/\s/g, '')
    const typed = values.manual ? addressLine(values.parts) : values.query.trim()
    const incomplete = values.manual
      ? !values.parts.line1?.trim() || !values.parts.city?.trim()
      : !typed
    const found: FormErrors = {
      name: values.legalName.trim() ? undefined : 'missing',
      country: !values.country,
      number:
        !number || (values.country === 'GB' && !UK_NUMBER.test(number)) ? NUMBER_ERROR : undefined,
      address: incomplete ? 'missing' : undefined,
    }
    // A picked suggestion is Google's own address: there is nothing to check.
    const picked = values.manual ? null : values.picked
    const entered: FoundAddress = picked ?? {
      line: typed,
      address: values.manual ? values.parts : { line1: typed },
    }
    let suggested: FoundAddress | undefined
    // Checked even when another field is wrong, so both are said at once (6106:107637).
    if (!incomplete && !picked && insisted !== typed) {
      setChecking(true)
      const check = await lookup.check(typed)
      setChecking(false)
      if (check.result === 'none') {
        setInsisted(typed)
        found.address = 'unverified'
      } else if (check.result === 'found' && !sameAddress(typed, check.match.line)) {
        suggested = check.match
      }
    }
    setErrors(found)
    if (Object.values(found).some(Boolean)) return
    if (suggested) setChoice({ entered, suggested, chosen: 'suggested' })
    else await send(entered)
  }

  const failed = Object.values(errors).some(Boolean)
  // Figma oddity, kept: errors turn Continue into Submit, except on Update
  // address with the search field (6132:35543).
  const label = failed && !(mode === 'update-address' && !values.manual) ? 'Submit' : 'Continue'
  const manualError = values.manual && errors.address !== undefined
  const arrow = <MaskIcon src="/dashboard/icons/arrow-right-circle-solid.svg" size={14} />

  return (
    <Modal
      open={open}
      onClose={onClose}
      // "Account Verification" is a first check. Not in Figma, which has none.
      title={mode === 'start' ? 'Account Verification' : 'Account Re-Verification'}
      icon={<MaskIcon src="/dashboard/icons/shield-check-solid.svg" size={14} />}
      width={584}
    >
      {choice ? (
        <>
          <div className="flex flex-col gap-[16px]">
            <div className="flex flex-col gap-[12px] text-body-s leading-19_5 text-text-primary">
              <h3 className="font-semibold text-trim-cap-lines">Address verification</h3>
              <p className="text-trim-cap-lines">
                We suggest updating address to a verified address.
                <br />
                Please confirm it or continue with the original one.
              </p>
            </div>
            <div role="radiogroup" aria-label="Address to use" className="flex flex-col gap-[8px]">
              {(['entered', 'suggested'] as const).map((key) => (
                <ListItemLocation
                  key={key}
                  title={key === 'entered' ? 'You entered:' : 'Suggested address:'}
                  address={onTwoLines(choice[key].line)}
                  showCheckMark={key === 'suggested'}
                  // Figma fills the chosen row (bg/input/hover).
                  state={choice.chosen === key ? 'selected-hover' : 'rest'}
                  onClick={() => !busy && setChoice({ ...choice, chosen: key })}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center justify-end gap-[10px]">
            <Button
              type="button"
              variant="primary"
              accent="default"
              size="md"
              disabled={busy}
              onClick={() => setChoice(null)}
            >
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              accent="blue"
              size="md"
              loading={busy}
              iconSuffix={arrow}
              onClick={() => void send(choice[choice.chosen])}
            >
              Submit
            </Button>
          </div>
        </>
      ) : (
        // `contents`, so the fields and the buttons sit in the card's 28px column.
        <form className="contents" noValidate onSubmit={(event) => void handleContinue(event)}>
          <div className="flex flex-col gap-[16px]">
            <div className="grid grid-cols-2 items-start gap-[12px] max-[560px]:grid-cols-1 max-[560px]:gap-[16px]">
              <TextInput
                label="Legal Business Name"
                autoComplete="organization"
                value={values.legalName}
                errorText={errors.name === 'mismatch' ? NAME_ERROR : undefined}
                invalid={errors.name === 'missing'}
                onChange={(event) => edit({ legalName: event.target.value }, 'name')}
              />
              <TextInput
                label="Legal Full Name"
                autoComplete="name"
                value={values.fullName}
                onChange={(event) => edit({ fullName: event.target.value }, 'other')}
              />
            </div>
            <div className="grid grid-cols-2 items-start gap-[12px] max-[560px]:grid-cols-1 max-[560px]:gap-[16px]">
              <InputSelection
                label="Business Country of Residence"
                // The field's placeholder isn't drawn in Figma, only a chosen country.
                placeholder="Select a country"
                options={COUNTRY_OPTIONS}
                // Figma draws the flags in the list only.
                showValueIcon={false}
                value={values.country}
                invalid={errors.country}
                onChange={(next) =>
                  // An address belongs to its country.
                  edit({ country: String(next), picked: null }, 'country')
                }
              />
              <TextInput
                // Figma writes "[Business Identification Number]" until a country is
                // picked; the brackets read as a placeholder. Only the UK's name for
                // it is drawn, so other countries keep the general one.
                label={
                  values.country === 'GB'
                    ? 'Company Registration Number'
                    : 'Business Identification Number'
                }
                autoComplete="off"
                value={values.number}
                errorText={errors.number}
                onChange={(event) => edit({ number: event.target.value }, 'number')}
              />
            </div>
            {/* The link sits 8px under the field, 16px once there is an error (6106:107637). */}
            <div
              className={`flex flex-col ${errors.address && !values.manual ? 'gap-[16px]' : 'gap-[8px]'}`}
            >
              <AddressSearchField
                label="Business Registered Address"
                value={values.query}
                errorText={errors.address && !values.manual ? ADDRESS_ERROR : undefined}
                onChange={(query) => edit({ query, picked: null }, 'address')}
                onSearch={lookup.search}
                onSelect={(suggestion) => {
                  const line = suggestion.description || suggestion.formatted_address || ''
                  edit({ query: line, picked: { line, address: {} } }, 'address')
                  void lookup
                    .details(suggestion.place_id)
                    .catch(() => null)
                    .then((picked) => {
                      if (!picked) return
                      setEdits((current) =>
                        // Changed again while Google answered: leave that alone.
                        current.query === line
                          ? {
                              ...current,
                              picked,
                              ...(current.manual ? { parts: picked.address } : {}),
                            }
                          : current,
                      )
                    })
                }}
              />
              {values.manual ? null : (
                <TextButton
                  type="button"
                  size="md"
                  bold
                  className="w-fit"
                  iconLeft={<MaskIcon src="/dashboard/icons/location-pin-solid.svg" size={11} />}
                  onClick={() => edit({ manual: true }, 'address')}
                >
                  Enter address manually
                </TextButton>
              )}
            </div>
            {values.manual ? (
              <>
                <TextInput
                  label="Address"
                  autoComplete="street-address"
                  value={values.parts.line1 ?? ''}
                  invalid={manualError}
                  onChange={(event) => editPart({ line1: event.target.value })}
                />
                <div className="grid grid-cols-3 items-start gap-[12px] max-[560px]:grid-cols-1 max-[560px]:gap-[16px]">
                  <TextInput
                    label="State/ County"
                    autoComplete="address-level1"
                    value={values.parts.region ?? ''}
                    invalid={manualError}
                    onChange={(event) => editPart({ region: event.target.value })}
                  />
                  <TextInput
                    label="Post/Zip Code"
                    autoComplete="postal-code"
                    value={values.parts.post_code ?? ''}
                    invalid={manualError}
                    onChange={(event) => editPart({ post_code: event.target.value })}
                  />
                  <TextInput
                    label="City"
                    autoComplete="address-level2"
                    value={values.parts.city ?? ''}
                    invalid={manualError}
                    onChange={(event) => editPart({ city: event.target.value })}
                  />
                </div>
              </>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-[10px]">
            {errors.other || manualError ? (
              <BannerSmall
                state="error"
                outline={false}
                showCloseButton={false}
                className="mr-auto max-w-full"
              >
                {errors.other ?? UNVERIFIED_ADDRESS}
              </BannerSmall>
            ) : null}
            <Button
              type="submit"
              variant="primary"
              accent="blue"
              size="md"
              loading={busy}
              iconSuffix={arrow}
            >
              {label}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export { ReverificationDialog }
