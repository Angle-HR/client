import { useMutation, useQuery } from '@tanstack/react-query'

import { sendRequest } from '@/config/api-client'

import type {
  HiringFrustration,
  HiringTool,
  Industry,
  OnboardingPayload,
  OnboardingResponse,
  Role,
  TeamSize,
  WaitlistPayload,
  WaitlistResponse,
} from './types'

// The waitlist lives in its own small service (the openhr-waitlist Cloudflare
// Worker, not the Open HR API): the landing site is static files, and the API
// has no waitlist. Cloudflare routes tryopenhr.com/api/* to the Worker.
// NEXT_PUBLIC_WAITLIST_API_URL points a local copy at a local Worker
// (`wrangler dev`, http://127.0.0.1:8787).
const WAITLIST_API_URL = (
  process.env.NEXT_PUBLIC_WAITLIST_API_URL || 'https://tryopenhr.com/api'
).replace(/\/+$/, '')

// Same envelope as the Open HR API ({ data } / { error: { code, message } }),
// so lib/api-error.ts reads its errors as it does the API's. No cookies, and
// a request that takes over 15 s fails.
const WAITLIST = { baseURL: WAITLIST_API_URL, timeout: 15_000 }

async function get<T>(path: string): Promise<T> {
  const { data } = await sendRequest<{ data: T }>({ ...WAITLIST, method: 'GET', url: path })
  return data.data
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const { data } = await sendRequest<{ data: T }>({ ...WAITLIST, method: 'POST', url: path, body })
  return data.data
}

const waitlistRequests = {
  joinWaitlist: (payload: WaitlistPayload) => post<WaitlistResponse>('/waitlist', payload),
  submitOnboarding: (payload: OnboardingPayload) =>
    post<OnboardingResponse>('/waitlist/onboarding', payload),
  getIndustries: () => get<Industry[]>('/industries'),
  getHiringTools: () => get<HiringTool[]>('/hiring-tools'),
  getHiringFrustrations: () => get<HiringFrustration[]>('/hiring-frustrations'),
  getRoles: () => get<Role[]>('/roles'),
  getTeamSizes: () => get<TeamSize[]>('/team-sizes'),
}

function useJoinWaitlist() {
  return useMutation({ mutationFn: waitlistRequests.joinWaitlist })
}

function useSubmitOnboarding() {
  return useMutation({ mutationFn: waitlistRequests.submitOnboarding })
}

// The lists only change when the Worker is redeployed.
const LIST_OPTIONS = { staleTime: 60 * 60 * 1000 }

/** The five survey option lists, with one loading/error state for app/survey/page.tsx. */
function useSurveyOptions() {
  const industries = useQuery({
    queryKey: ['waitlist', 'industries'],
    queryFn: waitlistRequests.getIndustries,
    ...LIST_OPTIONS,
  })
  const hiringTools = useQuery({
    queryKey: ['waitlist', 'hiring-tools'],
    queryFn: waitlistRequests.getHiringTools,
    ...LIST_OPTIONS,
  })
  const hiringFrustrations = useQuery({
    queryKey: ['waitlist', 'hiring-frustrations'],
    queryFn: waitlistRequests.getHiringFrustrations,
    ...LIST_OPTIONS,
  })
  const roles = useQuery({
    queryKey: ['waitlist', 'roles'],
    queryFn: waitlistRequests.getRoles,
    ...LIST_OPTIONS,
  })
  const teamSizes = useQuery({
    queryKey: ['waitlist', 'team-sizes'],
    queryFn: waitlistRequests.getTeamSizes,
    ...LIST_OPTIONS,
  })
  const queries = [industries, hiringTools, hiringFrustrations, roles, teamSizes]
  return {
    industries,
    hiringTools,
    hiringFrustrations,
    roles,
    teamSizes,
    isLoading: queries.some((q) => q.isLoading),
    isError: queries.some((q) => q.isError),
    refetch: () => queries.forEach((q) => q.refetch()),
  }
}

export {
  WAITLIST_API_URL,
  useJoinWaitlist,
  useSubmitOnboarding,
  useSurveyOptions,
  waitlistRequests,
}
