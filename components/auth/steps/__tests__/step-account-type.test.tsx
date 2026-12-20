import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { StepAccountType } from '../step-account-type'

vi.mock('@/lib/queries', () => ({
  useCountries: () => ({
    data: [{ id: 'gb', name: 'United Kingdom', slug: 'gb', icon_key: 'flag-gb' }],
    isLoading: false,
    isError: false,
  }),
  useCompanyRoles: () => ({
    data: [{ id: 'founder', name: 'Founder' }],
    isLoading: false,
    isError: false,
  }),
}))

describe('StepAccountType, back from the next step', () => {
  it('shows the saved business answers and sends them again on Continue', async () => {
    const onBusinessContinue = vi.fn()
    const onDisplayNameChange = vi.fn()
    const saved = {
      businessName: 'Angle Open Source Ltd',
      countryId: 'gb',
      legalFullName: 'Ada Lovelace',
      roleId: 'founder',
    }
    render(
      <StepAccountType
        accountType="business"
        businessDefaults={saved}
        onDisplayNameChange={onDisplayNameChange}
        onAccountTypeChange={vi.fn()}
        onIndividualContinue={vi.fn()}
        onBusinessContinue={onBusinessContinue}
      />,
    )
    expect(screen.getByLabelText('Legal Business Name')).toHaveValue(saved.businessName)
    expect(screen.getByLabelText('Legal Full Name')).toHaveValue(saved.legalFullName)
    // The preview beside the form picks the saved name up too.
    expect(onDisplayNameChange).toHaveBeenLastCalledWith(saved.businessName)

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(onBusinessContinue).toHaveBeenCalled())
    expect(onBusinessContinue.mock.calls[0]?.[0]).toEqual(saved)
  })

  it('shows the saved individual answers', () => {
    render(
      <StepAccountType
        accountType="individual"
        individualDefaults={{ firstName: 'Ada', lastName: 'Lovelace', countryId: 'gb' }}
        onAccountTypeChange={vi.fn()}
        onIndividualContinue={vi.fn()}
        onBusinessContinue={vi.fn()}
      />,
    )
    expect(screen.getByLabelText('First Name')).toHaveValue('Ada')
    expect(screen.getByLabelText('Last Name')).toHaveValue('Lovelace')
  })
})
