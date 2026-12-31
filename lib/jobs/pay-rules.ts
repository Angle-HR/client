import { marketsOf } from './draft-api'

import type { JobDraft } from './draft'
import type { DraftLookups } from './draft-api'

/** What the law says about showing pay in a job advert, in one market. */
interface PayRule {
  market: 'UK' | 'EU'
  title: string
  body: string
}

/**
 * The wording is ours for the UK (not in Figma, which has the EU's only).
 *
 * UK, checked 31 Dec 2026: not a legal requirement yet. The government said on
 * 5 Nov 2026 that it will legislate "as soon as possible" and asked employers to
 * show pay now, so this changes once there is a law:
 * https://www.gov.uk/government/news/new-say-what-you-pay-law-to-help-young-people-into-work
 */
const PAY_RULES: readonly PayRule[] = [
  {
    market: 'UK',
    title: 'UK pay transparency',
    body: 'Job adverts in the UK don’t have to show pay yet. In November 2026 the government said it will make this a legal requirement, and asked employers to start now.',
  },
  {
    market: 'EU',
    title: 'EU Pay Transparency Directive',
    body: 'Directive 2023/970 requires a salary range to be disclosed in job postings. Publishing the range is mandatory - you cannot hide it or show "competitive salary".',
  },
]

/**
 * The pay rules for where the job is. Places name their market, as they do when
 * the job is saved. A job open anywhere, or in a time zone (which names no
 * country), can reach people in both, so it gets both. None until a place is
 * chosen, and none for a market we have no wording for.
 */
function payRulesFor(
  draft: JobDraft,
  lookups: Pick<DraftLookups, 'companyAddress' | 'companyCountry'>,
): readonly PayRule[] {
  if (draft.hiringArea !== 'area') return PAY_RULES
  const chosen = new Set(marketsOf(draft, lookups).map((market) => market.market_code))
  return PAY_RULES.filter((rule) => chosen.has(rule.market))
}

export { payRulesFor }
export type { PayRule }
