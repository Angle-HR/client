import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { StepIdentificationAddress } from '../step-identification-address'

import type { IdentificationField } from '@/lib/types'

const field = {
  key: 'registration_number',
  label: 'Registration Number',
  required: true,
  pattern: '^RC\\d{7}$',
  format_hint: 'RC followed by 7 digits',
  placeholder: 'RC1234567',
} as IdentificationField

function renderStep() {
  return render(
    <StepIdentificationAddress
      fields={[field]}
      onSearchAddress={vi.fn().mockResolvedValue([])}
      onResolveSuggestion={vi.fn().mockResolvedValue(null)}
      onVerifyAddress={vi.fn().mockResolvedValue({ status: 'verified' })}
      onContinue={vi.fn()}
      onBack={vi.fn()}
    />,
  )
}

describe('StepIdentificationAddress registration number errors', () => {
  it('shows the short copy when the value is empty', async () => {
    renderStep()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Enter a valid registration number.')).toBeInTheDocument()
  })

  it('shows the short copy when the pattern does not match', async () => {
    renderStep()
    fireEvent.change(screen.getByLabelText('Registration Number'), { target: { value: 'nope' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() =>
      expect(screen.getByText('Enter a valid registration number.')).toBeInTheDocument(),
    )
    expect(screen.queryByText(/RC followed by/)).not.toBeInTheDocument()
  })
})

describe('StepIdentificationAddress, back from the next step', () => {
  it('shows what was saved and sends the same address again', async () => {
    const onContinue = vi.fn()
    const saved = {
      line_1: '1 High Street',
      city: 'London',
      post_code: 'EC1A 1AA',
      formatted_address: '1 High Street, London EC1A 1AA, UK',
    }
    render(
      <StepIdentificationAddress
        fields={[field]}
        onSearchAddress={vi.fn().mockResolvedValue([])}
        onResolveSuggestion={vi.fn().mockResolvedValue(null)}
        onVerifyAddress={vi.fn().mockResolvedValue({ status: 'verified' })}
        onContinue={onContinue}
        onBack={vi.fn()}
        initialValues={{
          identification: { registration_number: 'RC1234567' },
          entryMode: 'search',
          address: saved,
        }}
      />,
    )
    expect(screen.getByLabelText('Registration Number')).toHaveValue('RC1234567')
    expect(screen.getByDisplayValue(saved.formatted_address)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() =>
      expect(onContinue).toHaveBeenCalledWith({
        identification: { registration_number: 'RC1234567' },
        entryMode: 'search',
        address: saved,
      }),
    )
  })

  it('opens the manual form when the saved address was typed in by hand', () => {
    render(
      <StepIdentificationAddress
        fields={[field]}
        onSearchAddress={vi.fn().mockResolvedValue([])}
        onResolveSuggestion={vi.fn().mockResolvedValue(null)}
        onVerifyAddress={vi.fn().mockResolvedValue({ status: 'verified' })}
        onContinue={vi.fn()}
        onBack={vi.fn()}
        initialValues={{ entryMode: 'manual', address: { line_1: '2 Low Road', city: 'Leeds' } }}
      />,
    )
    expect(screen.getByLabelText('Address line 1')).toHaveValue('2 Low Road')
  })
})
