// Form rules for the sign-in, sign-up and onboarding steps.
//
// Written with zod/mini, whose checks are separate functions the bundler can
// leave out. The full `zod` build ships all of zod (about 60 kB gzipped) to
// every page that has one of these forms. The messages and the order of the
// checks match the earlier `zod` schemas exactly; schemas.test.ts checks that
// on generated input.
import * as z from 'zod/mini'

const EMAIL_MESSAGE = 'Please enter a valid email address.'
const PASSWORD_HINT = 'Password must be at least 8 characters and include both letters and numbers.'

/** Trimmed, then not empty. */
const filled = (message: string) => z.string().check(z.trim(), z.minLength(1, message))
/** Not empty (spaces count). */
const chosen = (message: string) => z.string().check(z.minLength(1, message))

const email = z.string().check(z.trim(), z.minLength(1, EMAIL_MESSAGE), z.email(EMAIL_MESSAGE))

const newPassword = z.string().check(
  z.minLength(1, PASSWORD_HINT),
  z.refine((value) => value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: PASSWORD_HINT,
  }),
)

const loginEmailSchema = z.object({ email })

const loginPasswordSchema = z.object({
  email,
  password: chosen('Please enter your password.'),
})

const signupSchema = z.object({ email, password: newPassword })

const forgotPasswordSchema = z.object({ email })

const resetPasswordSchema = z
  .object({
    password: newPassword,
    confirmPassword: chosen('Please confirm your password.'),
  })
  .check(
    z.refine((values) => values.password === values.confirmPassword, {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    }),
  )

const inviteJoinSchema = z.object({
  firstName: filled('Please enter your first name.'),
  lastName: filled('Please enter your last name.'),
  password: newPassword,
})

const individualAccountSchema = z.object({
  firstName: filled('Please enter your first name.'),
  lastName: filled('Please enter your last name.'),
  countryId: chosen('Please select your country.'),
})

const businessAccountSchema = z.object({
  businessName: filled('Please enter your legal business name.'),
  // Decides which business identification number the next step asks for, so it
  // has to be captured here.
  countryId: chosen('Select a country of residence'),
  legalFullName: filled('Please enter your legal full name.'),
  roleId: chosen('Please select your role.'),
})

const businessComplianceSchema = z.object({
  businessDescriptor: chosen('Please select an option.'),
  industryId: chosen('Please select your industry.'),
  employeeCount: filled('Please enter how many employees will use Open HR.'),
})

const individualComplianceSchema = z.object({
  businessDescriptor: z.string(),
  industryId: chosen('Please select the field you mostly hire in.'),
  employeeCount: z.string(),
})

export {
  PASSWORD_HINT,
  businessAccountSchema,
  businessComplianceSchema,
  forgotPasswordSchema,
  individualAccountSchema,
  individualComplianceSchema,
  inviteJoinSchema,
  loginEmailSchema,
  loginPasswordSchema,
  resetPasswordSchema,
  signupSchema,
}
