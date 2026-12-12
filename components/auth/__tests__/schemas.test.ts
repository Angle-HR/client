// @vitest-environment node
// The auth forms moved from `zod` to `zod/mini` to keep about 60 kB of zod out
// of the sign-in pages. This checks that nothing a user sees changed: for any
// input, the old schemas (copied below as they were) and the new ones agree on
// pass or fail, on the first message for each field, and on the cleaned values.
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import * as next from '@/components/auth/schemas'
import { forAll, gen } from '@/lib/testing/property'

import type { Gen } from '@/lib/testing/property'

const PASSWORD_HINT = 'Password must be at least 8 characters and include both letters and numbers.'
const email = z
  .string()
  .trim()
  .min(1, 'Please enter a valid email address.')
  .email('Please enter a valid email address.')
const passwordRule = z
  .string()
  .min(1, PASSWORD_HINT)
  .refine((value) => value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: PASSWORD_HINT,
  })

const before = {
  loginEmailSchema: z.object({ email }),
  loginPasswordSchema: z.object({
    email,
    password: z.string().min(1, 'Please enter your password.'),
  }),
  signupSchema: z.object({ email, password: passwordRule }),
  forgotPasswordSchema: z.object({ email }),
  resetPasswordSchema: z
    .object({
      password: passwordRule,
      confirmPassword: z.string().min(1, 'Please confirm your password.'),
    })
    .refine((values) => values.password === values.confirmPassword, {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    }),
  inviteJoinSchema: z.object({
    firstName: z.string().trim().min(1, 'Please enter your first name.'),
    lastName: z.string().trim().min(1, 'Please enter your last name.'),
    password: z
      .string()
      .min(1, PASSWORD_HINT)
      .refine((value) => value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value), {
        message: PASSWORD_HINT,
      }),
  }),
  individualAccountSchema: z.object({
    firstName: z.string().trim().min(1, 'Please enter your first name.'),
    lastName: z.string().trim().min(1, 'Please enter your last name.'),
    countryId: z.string().min(1, 'Please select your country.'),
  }),
  businessAccountSchema: z.object({
    businessName: z.string().trim().min(1, 'Please enter your legal business name.'),
    countryId: z.string().min(1, 'Select a country of residence'),
    legalFullName: z.string().trim().min(1, 'Please enter your legal full name.'),
    roleId: z.string().min(1, 'Please select your role.'),
  }),
  businessComplianceSchema: z.object({
    businessDescriptor: z.string().min(1, 'Please select an option.'),
    industryId: z.string().min(1, 'Please select your industry.'),
    employeeCount: z.string().trim().min(1, 'Please enter how many employees will use Open HR.'),
  }),
  individualComplianceSchema: z.object({
    businessDescriptor: z.string(),
    industryId: z.string().min(1, 'Please select the field you mostly hire in.'),
    employeeCount: z.string(),
  }),
}

// Field values that sit on every rule's edges: empty, spaces only, padded,
// emails that are nearly valid, passwords one character short or missing a
// digit, plus random text with awkward characters and the occasional non-string.
const nearEmail = gen.oneOf(
  'a@b.co',
  ' jo@example.com ',
  'jo@example',
  'jo@@example.com',
  'jo@exa mple.com',
  '@example.com',
  'jo.@example.com',
  'jo@-example.com',
  'jö@example.com',
  'jo@example.c',
  'JO@EXAMPLE.COM',
  'jo+tag@sub.example.co.uk',
)
const nearPassword = gen.oneOf(
  'abc1234',
  'abcd1234',
  'abcdefgh',
  '12345678',
  ' abc 123',
  'Ünï1234x',
)
const field: Gen<unknown> = gen.frequency(
  [3, gen.oneOf('', ' ', '\t', '  x  ', 'x')],
  [3, nearEmail],
  [3, nearPassword],
  [6, gen.text(20)],
  [1, gen.oneOf<unknown>(undefined, null, 7, true)],
)

/** pass/fail, the first message per field, and the cleaned values. */
function outcome(schema: { safeParse(input: unknown): unknown }, input: unknown) {
  const result = schema.safeParse(input) as
    | { success: true; data: unknown }
    | { success: false; error: { issues: Array<{ path: PropertyKey[]; message: string }> } }
  if (result.success) return { ok: true, data: result.data }
  const first: Record<string, string> = {}
  for (const issue of result.error.issues) first[issue.path.join('.')] ??= issue.message
  return { ok: false, first }
}

describe('auth form rules: zod/mini matches the old zod schemas', () => {
  for (const [name, old] of Object.entries(before)) {
    const keys = Object.keys(old.shape)
    it(`${name}: same result for any input`, () => {
      const input = gen.record(Object.fromEntries(keys.map((key) => [key, field])))
      forAll(
        input,
        (values) => {
          const schema = next[name as keyof typeof next]
          expect(outcome(schema as never, values)).toEqual(outcome(old, values))
        },
        { runs: 400 },
      )
    })
  }

  it('a mismatched confirmation is reported on confirmPassword', () => {
    const values = { password: 'abcd1234', confirmPassword: 'abcd1235' }
    expect(outcome(next.resetPasswordSchema, values)).toEqual({
      ok: false,
      first: { confirmPassword: 'Passwords do not match' },
    })
  })
})
