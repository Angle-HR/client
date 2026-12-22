import { describe, expect, it } from 'vitest'

import { applicationListParams, toApplicant } from '../api'
import {
  NO_FILTERS,
  activeFilters,
  filterQuery,
  filtersOnPage,
  passesOnPage,
  toggleFilter,
} from '../filters'

const row = toApplicant({ id: 'a1', tag_ids: ['t1'] })
const NONE = new Set<string>()

describe('candidate filters', () => {
  it('asks the server for one tag, Following and New', () => {
    const filters = { ...NO_FILTERS, tags: ['t1'], followed: true, unopened: true }
    expect(applicationListParams(filterQuery(filters))).toEqual({
      tag: 't1',
      followed: true,
      new: true,
    })
    expect(filtersOnPage(filters)).toBe(false)
    expect(activeFilters(filters)).toBe(3)
    expect(applicationListParams(filterQuery(NO_FILTERS))).toEqual({})
  })

  it('matches several tags on the page, any of them', () => {
    const filters = { ...NO_FILTERS, tags: ['t1', 't2'] }
    expect(applicationListParams(filterQuery(filters))).toEqual({})
    expect(filtersOnPage(filters)).toBe(true)
    expect(passesOnPage(row, filters, NONE)).toBe(true)
    expect(passesOnPage(row, { ...NO_FILTERS, tags: ['t2', 't3'] }, NONE)).toBe(false)
  })

  it('matches candidates with a link on the page', () => {
    const filters = { ...NO_FILTERS, withLinks: true }
    expect(filtersOnPage(filters)).toBe(true)
    expect(activeFilters(filters)).toBe(1)
    expect(passesOnPage(row, filters, NONE)).toBe(false)
    const linked = toApplicant({ id: 'a2', links: [{ type: 'github', url: 'https://g.example' }] })
    expect(passesOnPage(linked, filters, NONE)).toBe(true)
  })

  it('splits Reviewed from Not reviewed by whether anyone opened it', () => {
    const fresh = toApplicant({ id: 'a3', opened: false })
    const reviewed = { ...NO_FILTERS, reviewed: true }
    expect(filtersOnPage(reviewed)).toBe(true)
    expect(passesOnPage(row, reviewed, NONE)).toBe(true)
    expect(passesOnPage(fresh, reviewed, NONE)).toBe(false)
    expect(applicationListParams(filterQuery({ ...NO_FILTERS, notReviewed: true }))).toEqual({
      new: true,
    })
  })

  it('never has Reviewed on with New applicants or Not reviewed', () => {
    const waiting = toggleFilter(toggleFilter(NO_FILTERS, 'unopened'), 'notReviewed')
    expect(activeFilters(waiting)).toBe(2)
    const reviewed = toggleFilter(waiting, 'reviewed')
    expect(reviewed).toEqual({ ...NO_FILTERS, reviewed: true })
    expect(toggleFilter(reviewed, 'notReviewed')).toEqual({ ...NO_FILTERS, notReviewed: true })
    expect(toggleFilter(reviewed, 'reviewed')).toEqual(NO_FILTERS)
  })

  it('matches stars on the page', () => {
    const filters = { ...NO_FILTERS, starred: true }
    expect(filtersOnPage(filters)).toBe(true)
    expect(passesOnPage(row, filters, NONE)).toBe(false)
    expect(passesOnPage(row, filters, new Set(['a1']))).toBe(true)
  })
})
