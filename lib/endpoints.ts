/**
 * One path segment. Ids and tokens arrive in links people can edit (an invite,
 * an offer, a careers page), and a "/", "?" or "#" in one would point the
 * request, with the session's cookies, at another endpoint. Encoded, a value
 * stays one segment. "." and ".." are refused: URLs resolve them even when
 * percent-encoded. Real ids (UUIDs, url-safe tokens) come out unchanged.
 */
function seg(value: string): string {
  if (value === '.' || value === '..') throw new Error('Not a valid id')
  return encodeURIComponent(value)
}

const ENDPOINTS = {
  countries: () => '/countries',
  auth: {
    signup: () => '/auth/signup',
    login: () => '/auth/login',
    loginOtpRequest: () => '/auth/login/otp/request',
    loginOtpVerify: () => '/auth/login/otp/verify',
    loginTotp: () => '/auth/login/totp',
    logout: () => '/auth/logout',
    verifyEmail: () => '/auth/verify-email',
    resendVerification: () => '/auth/resend-verification',
    forgotPassword: () => '/auth/forgot-password',
    resetPassword: () => '/auth/reset-password',
    me: () => '/auth/me',
    invite: (token: string) => `/auth/invite/${seg(token)}`,
    acceptInvite: () => '/auth/accept-invite',
    totpEnroll: () => '/auth/totp/enroll',
    totpConfirm: () => '/auth/totp/confirm',
    totpDisable: () => '/auth/totp/disable',
  },
  organizations: {
    invites: () => '/organizations/invites',
  },
  jobs: {
    list: () => '/jobs',
    counts: () => '/jobs/counts',
    one: (id: string) => `/jobs/${seg(id)}`,
    /** pause, resume, close, reopen, archive, to-draft, withdraw or publish. */
    transition: (id: string, action: string) => `/jobs/${seg(id)}/${seg(action)}`,
    bulk: () => '/jobs/bulk',
    export: () => '/jobs/export',
    duplicate: (id: string) => `/jobs/${seg(id)}/duplicate`,
    details: (id: string) => `/jobs/${seg(id)}/details`,
    members: (id: string) => `/jobs/${seg(id)}/members`,
    preview: (id: string) => `/jobs/${seg(id)}/preview`,
    /** The compliance check: a dry run of publishing, nothing is written. */
    publishCheck: (id: string) => `/jobs/${seg(id)}/publish-check`,
    /** Publishes the job. Also reachable as the `publish` transition. */
    publish: (id: string) => `/jobs/${seg(id)}/publish`,
    applicationForm: (id: string) => `/jobs/${seg(id)}/application-form`,
    compliance: (id: string) => `/jobs/${seg(id)}/compliance`,
    complianceGate: (id: string, gateId: string) => `/jobs/${seg(id)}/compliance/${seg(gateId)}`,
    disqualificationRules: (id: string) => `/jobs/${seg(id)}/disqualification-rules`,
    markets: (id: string) => `/jobs/${seg(id)}/markets`,
    shareKit: (id: string) => `/jobs/${seg(id)}/share-kit`,
    dismissDuplicates: (id: string) => `/jobs/${seg(id)}/duplicates/dismiss`,
    applications: (id: string) => `/jobs/${seg(id)}/applications`,
    application: (id: string, appId: string) => `/jobs/${seg(id)}/applications/${seg(appId)}`,
    otherApplications: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/others`,
    /** Not in the API yet, down to applicationRestore (mock only). */
    applicationJob: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/job`,
    applicationCopy: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/copy`,
    applicationRestore: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/restore`,
    applicationFile: (id: string, appId: string, fileId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/files/${seg(fileId)}`,
    applicationReview: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/review`,
    applicationStatus: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/status`,
    stages: (id: string) => `/jobs/${seg(id)}/stages`,
    stagesOrder: (id: string) => `/jobs/${seg(id)}/stages/order`,
    stage: (id: string, stageId: string) => `/jobs/${seg(id)}/stages/${seg(stageId)}`,
    applicationStage: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/stage`,
    bulkStage: (id: string) => `/jobs/${seg(id)}/applications/bulk/stage`,
    applicationsExport: (id: string) => `/jobs/${seg(id)}/applications/export`,
    applicationNotes: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/notes`,
    applicationNote: (id: string, appId: string, noteId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/notes/${seg(noteId)}`,
    /** Not in the API yet, down to applicationNoteFile (mock only). */
    applicationNoteRestore: (id: string, appId: string, noteId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/notes/${seg(noteId)}/restore`,
    applicationNotesRead: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/notes/read`,
    applicationNoteFiles: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/note-attachments`,
    applicationNoteFile: (id: string, appId: string, fileId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/note-attachments/${seg(fileId)}`,
    applicationTags: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/tags`,
    applicationAssignees: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/assignees`,
    applicationContactInfo: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/contact-info`,
    applicationFollow: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/follow`,
    applicationActivity: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/activity`,
    applicationEmails: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/emails`,
    applicationEmail: (id: string, appId: string, messageId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/emails/${seg(messageId)}`,
    applicationEmailForward: (id: string, appId: string, messageId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/emails/${seg(messageId)}/forward`,
    applicationEmailPreview: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/emails/preview`,
    applicationAttachments: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/email-attachments`,
    applicationAttachment: (id: string, appId: string, attachmentId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/email-attachments/${seg(attachmentId)}`,
    /** Not in the API yet: the resume as the server reads it (mock only). */
    applicationParsedResume: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/parsed-resume`,
    applicationInterviews: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/interviews`,
    applicationInterview: (id: string, appId: string, interviewId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/interviews/${seg(interviewId)}`,
    /** Not in the API yet: booking links sent to this candidate (mock only). */
    applicationBookingLinks: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/booking-links`,
    applicationBookingLink: (id: string, appId: string, sentId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/booking-links/${seg(sentId)}`,
    applicationOffers: (id: string, appId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/offers`,
    applicationOffer: (id: string, appId: string, offerId: string) =>
      `/jobs/${seg(id)}/applications/${seg(appId)}/offers/${seg(offerId)}`,
  },
  /** No sign-in. The id is the job's `public_id`. */
  public: {
    company: (slug: string) => `/public/companies/${seg(slug)}`,
    job: (publicId: string) => `/public/jobs/${seg(publicId)}`,
    applications: (publicId: string) => `/public/jobs/${seg(publicId)}/applications`,
    uploads: (publicId: string) => `/public/jobs/${seg(publicId)}/uploads`,
    offer: (token: string) => `/public/offers/${seg(token)}`,
    offerSign: (token: string) => `/public/offers/${seg(token)}/sign`,
    offerDecline: (token: string) => `/public/offers/${seg(token)}/decline`,
    offerDocument: (token: string) => `/public/offers/${seg(token)}/document`,
  },
  organization: {
    agreements: () => '/organization/agreements',
    dpia: () => '/organization/dpia',
    privacyContact: () => '/organization/privacy-contact',
    verification: () => '/organization/verification',
    verificationChangeCountry: () => '/organization/verification/change-country',
    verificationConfirmAddress: () => '/organization/verification/confirm-address',
    verificationConfirmName: () => '/organization/verification/confirm-name',
    verificationRetry: () => '/organization/verification/retry',
  },
  hiring: {
    me: () => '/hiring/me',
    /** Everyone who has applied to a job the person can see. */
    candidates: () => '/hiring/candidates',
    settings: () => '/hiring/settings',
    applicantSettings: () => '/hiring/applicant-settings',
    tags: () => '/hiring/tags',
    tag: (id: string) => `/hiring/tags/${seg(id)}`,
    disqualificationReasons: () => '/hiring/disqualification-reasons',
    emailTemplates: () => '/hiring/email-templates',
    /** Not in the API yet: the person's email signatures (mock only). */
    signatures: () => '/hiring/signatures',
    signature: (id: string) => `/hiring/signatures/${seg(id)}`,
    signatureRestore: (id: string) => `/hiring/signatures/${seg(id)}/restore`,
    emailTemplate: (id: string) => `/hiring/email-templates/${seg(id)}`,
    emailSettings: () => '/hiring/email-settings',
    /** Not in the API yet: only the local mock API answers it (lib/applications/mailbox.ts). */
    mailbox: () => '/hiring/mailbox',
    /** Not in the API yet: the person's booking links and hours (lib/applications/events.ts). */
    bookingLinks: () => '/hiring/booking-links',
    bookingLink: (id: string) => `/hiring/booking-links/${seg(id)}`,
    availability: () => '/hiring/availability',
    offerTemplates: () => '/hiring/offer-templates',
    offerTemplate: (id: string) => `/hiring/offer-templates/${seg(id)}`,
    myInterviews: () => '/hiring/interviews/mine',
    people: () => '/hiring/people',
    catalog: () => '/hiring/catalog',
    departments: () => '/hiring/departments',
    timezones: () => '/hiring/timezones',
    skills: () => '/hiring/skills',
    templates: () => '/hiring/templates',
    template: (id: string) => `/hiring/templates/${seg(id)}`,
    templateDuplicate: (id: string) => `/hiring/templates/${seg(id)}/duplicate`,
    templateExport: (id: string) => `/hiring/templates/${seg(id)}/export`,
  },
  onboarding: {
    profile: () => '/onboarding/profile',
    address: () => '/onboarding/address',
    addressSearch: () => '/onboarding/address/search',
    addressVerify: () => '/onboarding/address/verify',
    compliance: () => '/onboarding/compliance',
    identificationRequirements: () => '/onboarding/identification-requirements',
    business: () => '/onboarding/business',
    complete: () => '/onboarding/complete',
    status: () => '/onboarding/status',
    businessTypes: () => '/onboarding/business-types',
    companyRoles: () => '/onboarding/company-roles',
    industries: () => '/onboarding/industries',
  },
}

export { ENDPOINTS }
