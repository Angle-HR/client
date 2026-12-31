import { describe, expect, it } from 'vitest'

import { EMPTY_DRAFT } from '../jobs/draft'
import { payRulesFor } from '../jobs/pay-rules'

const NO_COUNTRY = '1 Example Street, London, EC1A 1AA'

const marketsFor = (areas: string[], lookups = {}) =>
  payRulesFor({ ...EMPTY_DRAFT, hiringArea: 'area', areas }, lookups).map((rule) => rule.market)

describe('the pay rules shown on a job', () => {
  it('are the UK’s for a place in the UK', () => {
    expect(marketsFor(['United Kingdom'])).toEqual(['UK'])
    expect(marketsFor(['London, UK'])).toEqual(['UK'])
    expect(marketsFor(['Edinburgh, Scotland'])).toEqual(['UK'])
  })

  it('are the EU’s for one of its countries, and both for a job in both', () => {
    expect(marketsFor(['Berlin, Germany'])).toEqual(['EU'])
    expect(marketsFor(['Berlin, Germany', 'London, UK'])).toEqual(['UK', 'EU'])
  })

  it('use the company’s country for its address, when that names none', () => {
    const company = { companyAddress: NO_COUNTRY, companyCountry: 'GB' }
    expect(marketsFor([NO_COUNTRY], company)).toEqual(['UK'])
    expect(marketsFor([NO_COUNTRY], { ...company, companyCountry: 'DE' })).toEqual(['EU'])
  })

  it('are none with no place chosen, or one we have no wording for', () => {
    expect(marketsFor([])).toEqual([])
    expect(marketsFor(['United States'])).toEqual([])
  })

  it('are both for a job open anywhere or in a time zone', () => {
    for (const hiringArea of ['anywhere', 'timezone'] as const) {
      const rules = payRulesFor({ ...EMPTY_DRAFT, hiringArea }, {})
      expect(rules.map((rule) => rule.market)).toEqual(['UK', 'EU'])
    }
  })

  it('never say the UK already requires it: there is no law yet', () => {
    const [uk] = payRulesFor({ ...EMPTY_DRAFT, hiringArea: 'area', areas: ['United Kingdom'] }, {})
    expect(uk?.body).toContain('don’t have to show pay yet')
  })
})
