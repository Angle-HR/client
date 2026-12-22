// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  FULL_PERMISSIONS,
  LIMITED_PERMISSIONS,
  canChangeClosingDate,
  toJobPermissions,
  withPermissionsOverride,
} from '../jobs/permissions'

describe('job permissions', () => {
  const open = [{ status: 'open' }, { status: 'paused' }]

  it('offers the closing date to a full user with an open job selected', () => {
    expect(canChangeClosingDate(FULL_PERMISSIONS, open)).toBe(true)
    expect(canChangeClosingDate(FULL_PERMISSIONS, [{ status: 'paused' }])).toBe(false)
  })

  it('never offers it to a user with limited permission', () => {
    expect(canChangeClosingDate(LIMITED_PERMISSIONS, open)).toBe(false)
  })

  it('can be overridden from the URL until the API serves it', () => {
    expect(withPermissionsOverride(FULL_PERMISSIONS, 'limited')).toEqual(LIMITED_PERMISSIONS)
    expect(withPermissionsOverride(LIMITED_PERMISSIONS, 'full')).toEqual(FULL_PERMISSIONS)
    expect(withPermissionsOverride(LIMITED_PERMISSIONS, null)).toEqual(LIMITED_PERMISSIONS)
    expect(withPermissionsOverride(FULL_PERMISSIONS, 'nonsense')).toEqual(FULL_PERMISSIONS)
  })

  it('previews each of the three tiers: only Tier 1 may change a closing date', () => {
    // Tier 1 is Founder and HR 1; Tier 2 is HR 2; Tier 3 is Line manager.
    expect(withPermissionsOverride(LIMITED_PERMISSIONS, 'tier1')).toEqual(FULL_PERMISSIONS)
    expect(withPermissionsOverride(FULL_PERMISSIONS, 'tier2')).toEqual(LIMITED_PERMISSIONS)
    expect(withPermissionsOverride(FULL_PERMISSIONS, 'tier3')).toEqual(LIMITED_PERMISSIONS)
    // Only the tiers' own names count, not anything an object happens to have.
    expect(withPermissionsOverride(FULL_PERMISSIONS, 'toString')).toEqual(FULL_PERMISSIONS)
    expect(withPermissionsOverride(LIMITED_PERMISSIONS, 'constructor')).toEqual(LIMITED_PERMISSIONS)
  })

  it('a row menu asks the same question for its one job', () => {
    expect(canChangeClosingDate(FULL_PERMISSIONS, [{ status: 'open' }])).toBe(true)
    for (const status of ['paused', 'draft', 'closed', 'archived']) {
      expect(canChangeClosingDate(FULL_PERMISSIONS, [{ status }])).toBe(false)
    }
    expect(canChangeClosingDate(LIMITED_PERMISSIONS, [{ status: 'open' }])).toBe(false)
  })

  it('reads the closing date flag from the permission to edit a published job', () => {
    expect(toJobPermissions(['job.archive', 'job.edit.published'])).toEqual(FULL_PERMISSIONS)
    expect(toJobPermissions(['job.archive'])).toEqual(LIMITED_PERMISSIONS)
    expect(toJobPermissions(undefined)).toEqual(LIMITED_PERMISSIONS)
  })
})
