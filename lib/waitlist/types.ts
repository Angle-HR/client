// Shapes of the waitlist service (the openhr-waitlist Cloudflare Worker). The
// ids and fields match the Open HR server's old waitlist tables, so the data
// can move into the server unchanged.

export type WaitlistStep = 'intro' | 'success' | 'survey' | 'early-access' | 'thanks'

export interface WaitlistPayload {
  email: string
}

export interface WaitlistResponse {
  message: string
  /** Two-letter country Cloudflare saw the signup from, or "unknown". */
  region: string
  /** Ties the survey to this signup. Kept in sessionStorage for /survey. */
  token: string
}

export interface Industry {
  id: string
  name: string
  slug: string
  emoji?: string
}

export interface HiringFrustration {
  id: string
  description: string
  slug: string
  emoji?: string
}

export interface HiringTool {
  id: string
  name: string
  slug: string
  icon_url?: string
}

export interface Role {
  id: string
  name: string
  slug: string
  emoji?: string
}

export interface TeamSize {
  id: string
  label: string
  min_size: number
  max_size?: number
}

export interface OnboardingPayload {
  token: string
  industry_ids: string[]
  tool_ids: string[]
  frustration_ids: string[]
  role_id: string
  team_size_id: string
  other_industry?: string
  other_tool?: string
  other_frustration?: string
  wants_early_access: boolean
  wants_user_testing: boolean
}

export interface OnboardingResponse {
  message: string
}
